package com.techniwhen.data

import android.content.Context
import android.content.SharedPreferences
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import com.google.gson.Gson
import com.google.gson.GsonBuilder
import com.techniwhen.notifications.NotificationHelper
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

class TechniRepository(context: Context) {

    private val appContext: Context = context.applicationContext
    private val prefs: SharedPreferences =
        appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val gson: Gson = GsonBuilder().disableHtmlEscaping().create()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val refreshMutex = Mutex()

    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .followRedirects(true)
        .followSslRedirects(true)
        .build()

    private val _settingsFlow = MutableStateFlow(loadSettings())
    val settingsFlow: StateFlow<UserSettings> = _settingsFlow.asStateFlow()

    private val _availableClassesFlow = MutableStateFlow(TechniDefaults.ALL_SCHOOL_CLASSES)
    val availableClassesFlow: StateFlow<List<SchoolClass>> = _availableClassesFlow.asStateFlow()

    private val _bundleFlow = MutableStateFlow<ClassScheduleBundle?>(null)
    val bundleFlow: StateFlow<ClassScheduleBundle?> = _bundleFlow.asStateFlow()

    private val _syncStateFlow = MutableStateFlow(
        SyncState(
            isSyncing = false,
            isOffline = !isNetworkConnected(),
            lastError = null,
            lastSyncTimeFormatted = ""
        )
    )
    val syncStateFlow: StateFlow<SyncState> = _syncStateFlow.asStateFlow()

    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    init {
        val initialClsId = _settingsFlow.value.selectedClsId
        val initialBundle = loadCachedOrSeedBundle(initialClsId)
        if (initialBundle != null) {
            _bundleFlow.value = initialBundle
            _syncStateFlow.value = _syncStateFlow.value.copy(
                lastSyncTimeFormatted = formatEpochTime(initialBundle.lastSyncedEpochMillis)
            )
        }
    }

    fun updateSettings(transform: (UserSettings) -> UserSettings) {
        val previous = _settingsFlow.value
        val updated = transform(previous)
        _settingsFlow.value = updated
        saveSettings(updated)

        if (updated.selectedClsId != previous.selectedClsId) {
            val cached = loadCachedOrSeedBundle(updated.selectedClsId)
            if (cached != null) {
                _bundleFlow.value = cached
            }
            scope.launch {
                refresh(forceNetwork = true)
            }
        }
    }

    fun selectClass(clsId: Int) {
        val previous = _settingsFlow.value
        if (previous.selectedClsId != clsId) {
            val updated = previous.copy(selectedClsId = clsId)
            _settingsFlow.value = updated
            saveSettings(updated)
        }
        val cached = loadCachedOrSeedBundle(clsId)
        if (cached != null) {
            _bundleFlow.value = cached
            _syncStateFlow.value = _syncStateFlow.value.copy(
                lastSyncTimeFormatted = formatEpochTime(cached.lastSyncedEpochMillis)
            )
        }
        scope.launch {
            refresh(forceNetwork = true)
        }
    }

    suspend fun refresh(forceNetwork: Boolean = true): Result<ClassScheduleBundle> {
        return refreshMutex.withLock {
            val clsId = _settingsFlow.value.selectedClsId

            if (!forceNetwork) {
                val cached = _bundleFlow.value?.takeIf { it.clsId == clsId }
                    ?: loadCachedOrSeedBundle(clsId)
                if (cached != null) {
                    _bundleFlow.value = cached
                    return@withLock Result.success(cached)
                }
            }

            _syncStateFlow.value = _syncStateFlow.value.copy(
                isSyncing = true,
                lastError = null
            )

            try {
                val bundle = withContext(Dispatchers.IO) {
                    fetchLiveBundle(clsId)
                }

                saveBundleToDisk(bundle)
                _bundleFlow.value = bundle
                _syncStateFlow.value = SyncState(
                    isSyncing = false,
                    isOffline = false,
                    lastError = null,
                    lastSyncTimeFormatted = formatEpochTime(bundle.lastSyncedEpochMillis)
                )

                processNotificationsForBundle(bundle)
                Result.success(bundle)
            } catch (e: Throwable) {
                val fallback = _bundleFlow.value?.takeIf { it.clsId == clsId }
                    ?: loadCachedOrSeedBundle(clsId)
                if (fallback != null) {
                    _bundleFlow.value = fallback
                }
                _syncStateFlow.value = SyncState(
                    isSyncing = false,
                    isOffline = true,
                    lastError = "אין חיבור לאינטרנט — מוצג העדכון השמור האחרון",
                    lastSyncTimeFormatted = fallback?.let { formatEpochTime(it.lastSyncedEpochMillis) }
                        ?: _syncStateFlow.value.lastSyncTimeFormatted
                )
                Result.failure(e)
            }
        }
    }

    fun startNetworkMonitor() {
        if (networkCallback != null) return
        val cm = appContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return

        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                val wasOffline = _syncStateFlow.value.isOffline
                _syncStateFlow.value = _syncStateFlow.value.copy(
                    isOffline = false,
                    lastError = null
                )
                if (wasOffline) {
                    scope.launch {
                        refresh(forceNetwork = true)
                    }
                }
            }

            override fun onLost(network: Network) {
                if (!isNetworkConnected()) {
                    _syncStateFlow.value = _syncStateFlow.value.copy(
                        isOffline = true
                    )
                }
            }
        }

        try {
            val request = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            cm.registerNetworkCallback(request, callback)
            networkCallback = callback
        } catch (_: Throwable) {
        }
    }

    fun stopNetworkMonitor() {
        val callback = networkCallback ?: return
        networkCallback = null
        val cm = appContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return
        try {
            cm.unregisterNetworkCallback(callback)
        } catch (_: Throwable) {
        }
    }

    private suspend fun fetchLiveBundle(clsId: Int): ClassScheduleBundle = coroutineScope {
        val changestableDeferred = async { fetchTabHtml("changestable", clsId, weekOffset = null) }
        val changestableWeek1Deferred = async {
            runCatching { fetchTabHtml("changestable", clsId, weekOffset = 1) }.getOrNull()
        }
        val timetableDeferred = async {
            runCatching { fetchTabHtml("timetable", clsId, weekOffset = null) }.getOrNull()
        }
        val changesDeferred = async {
            runCatching { fetchTabHtml("changes", clsId, weekOffset = null) }.getOrNull()
        }
        val examsDeferred = async {
            runCatching { fetchTabHtml("exams", clsId, weekOffset = null) }.getOrNull()
        }
        val eventsDeferred = async {
            runCatching { fetchTabHtml("events", clsId, weekOffset = null) }.getOrNull()
        }
        val messagesDeferred = async {
            runCatching { fetchTabHtml("messages", clsId, weekOffset = null) }.getOrNull()
        }

        val changestableHtml = changestableDeferred.await()
        val parsedClasses = TechniParser.parseClasses(changestableHtml)
        if (parsedClasses.isNotEmpty()) {
            _availableClassesFlow.value = parsedClasses
        }

        TechniParser.buildBundle(
            clsId = clsId,
            changestableHtml = changestableHtml,
            changestableWeek1Html = changestableWeek1Deferred.await(),
            timetableHtml = timetableDeferred.await(),
            changesHtml = changesDeferred.await(),
            examsHtml = examsDeferred.await(),
            eventsHtml = eventsDeferred.await(),
            messagesHtml = messagesDeferred.await(),
            lastSyncedEpochMillis = System.currentTimeMillis()
        )
    }

    private fun fetchTabHtml(tab: String, clsId: Int, weekOffset: Int?): String {
        val url = buildString {
            append("https://techni.shahaf.site/?tab=")
            append(tab)
            append("&cls=")
            append(clsId)
            if (weekOffset != null) {
                append("&week=")
                append(weekOffset)
            }
        }
        val request = Request.Builder()
            .url(url)
            .header("User-Agent", "TechniWhen-Android/1.0 (https://techni.shahaf.site)")
            .header("Accept", "text/html,application/xhtml+xml")
            .get()
            .build()

        httpClient.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IllegalStateException("HTTP ${response.code} for $url")
            }
            val body = response.body?.string()
                ?: throw IllegalStateException("Empty response body for $url")
            if (!body.contains("tt-module")) {
                throw IllegalStateException("Unexpected HTML payload for $url")
            }
            return body
        }
    }

    private fun cacheFileForClass(clsId: Int): File {
        return File(appContext.filesDir, "cache_cls_${clsId}.json")
    }

    private fun saveBundleToDisk(bundle: ClassScheduleBundle) {
        try {
            val file = cacheFileForClass(bundle.clsId)
            file.writeText(gson.toJson(bundle), Charsets.UTF_8)
        } catch (_: Throwable) {
        }
    }

    private fun loadCachedOrSeedBundle(clsId: Int): ClassScheduleBundle? {
        // 1. Try disk cache in context.filesDir
        val file = cacheFileForClass(clsId)
        if (file.exists()) {
            try {
                val json = file.readText(Charsets.UTF_8)
                val cached = gson.fromJson(json, ClassScheduleBundle::class.java)
                if (cached != null && cached.currentWeekDays.isNotEmpty()) {
                    return cached
                }
            } catch (_: Throwable) {
            }
        }

        // 2. Fall back to bundled assets/seed/ HTML
        return loadSeedBundleFromAssets(clsId)
    }

    private fun loadSeedBundleFromAssets(clsId: Int): ClassScheduleBundle? {
        return try {
            val schoolClass = TechniDefaults.findClass(clsId)
            val seedPrefix = when {
                clsId == 24 -> "cls24"
                clsId == 1 -> "cls1"
                clsId == 8 -> "cls8"
                clsId == 16 -> "cls16"
                schoolClass.grade == "ט" -> "cls1"
                schoolClass.grade == "י" -> "cls8"
                schoolClass.grade == "יא" -> "cls16"
                else -> "cls24"
            }

            val changestableHtml = readSeedAsset("${seedPrefix}_changestable.html")
                ?: readSeedAsset("cls24_changestable.html")
                ?: return null
            val week1Html = readSeedAsset("${seedPrefix}_changestable_week1.html")
                ?: if (seedPrefix == "cls24") readSeedAsset("cls24_changestable_week1.html") else null
            val timetableHtml = readSeedAsset("${seedPrefix}_timetable.html")
            val changesHtml = readSeedAsset("${seedPrefix}_changes.html")
            val examsHtml = readSeedAsset("${seedPrefix}_exams.html")
                ?: readSeedAsset("cls24_exams.html")
            val eventsHtml = readSeedAsset("${seedPrefix}_events.html")
                ?: readSeedAsset("cls24_events.html")
            val messagesHtml = readSeedAsset("${seedPrefix}_messages.html")

            val parsed = TechniParser.buildBundle(
                clsId = clsId,
                changestableHtml = changestableHtml,
                changestableWeek1Html = week1Html,
                timetableHtml = timetableHtml,
                changesHtml = changesHtml,
                examsHtml = examsHtml,
                eventsHtml = eventsHtml,
                messagesHtml = messagesHtml,
                lastSyncedEpochMillis = System.currentTimeMillis()
            )
            parsed.copy(classDisplayName = schoolClass.displayName)
        } catch (_: Throwable) {
            null
        }
    }

    private fun readSeedAsset(fileName: String): String? {
        return try {
            appContext.assets.open("seed/$fileName").bufferedReader(Charsets.UTF_8).use {
                it.readText()
            }
        } catch (_: Throwable) {
            null
        }
    }

    private fun processNotificationsForBundle(bundle: ClassScheduleBundle) {
        val settings = _settingsFlow.value
        val clsId = bundle.clsId

        // 1. Schedule Change Notifications (Cancellations & Substitutions)
        val changesKey = "notified_changes_cls_$clsId"
        val hadSavedChangesSet = prefs.contains(changesKey)
        val seenChangeIds = prefs.getStringSet(changesKey, emptySet())?.toMutableSet() ?: mutableSetOf()

        if (settings.notifyChanges) {
            val newChanges = if (!hadSavedChangesSet) {
                // On first sync for this class, only notify today's active changes (at most 2)
                val serverDate = bundle.serverUpdateTimestamp.substringBefore(",").trim()
                bundle.flatChanges.filter { it.dateString == serverDate }.take(2)
            } else {
                bundle.flatChanges.filter { it.id !in seenChangeIds }.take(3)
            }

            for (change in newChanges) {
                NotificationHelper.notifyScheduleChange(
                    context = appContext,
                    classDisplayName = bundle.classDisplayName,
                    change = change
                )
            }
        }
        seenChangeIds.addAll(bundle.flatChanges.map { it.id })
        prefs.edit().putStringSet(changesKey, seenChangeIds).apply()

        // 2. Upcoming Exam Reminders (Exams within 0..7 days)
        val examsKey = "notified_exams_cls_$clsId"
        val seenExamIds = prefs.getStringSet(examsKey, emptySet())?.toMutableSet() ?: mutableSetOf()

        if (settings.notifyExamsWeek) {
            val upcomingWeekExams = bundle.exams.filter {
                it.daysUntil in 0..7 && it.id !in seenExamIds
            }
            for (exam in upcomingWeekExams.take(2)) {
                NotificationHelper.notifyUpcomingExam(
                    context = appContext,
                    classDisplayName = bundle.classDisplayName,
                    exam = exam
                )
                seenExamIds.add(exam.id)
            }
            prefs.edit().putStringSet(examsKey, seenExamIds).apply()
        }
    }

    private fun loadSettings(): UserSettings {
        val clsId = prefs.getInt(KEY_SELECTED_CLS_ID, 24)
        val themeId = prefs.getString(KEY_THEME_ID, AppThemeOption.CATPPUCCIN_MOCHA.id)
        val autoSync = prefs.getBoolean(KEY_AUTO_SYNC_5M, true)
        val notifyChanges = prefs.getBoolean(KEY_NOTIFY_CHANGES, true)
        val notifyExams = prefs.getBoolean(KEY_NOTIFY_EXAMS_WEEK, true)
        val showZeroHour = prefs.getBoolean(KEY_SHOW_ZERO_HOUR, true)
        val showCollege = prefs.getBoolean(KEY_SHOW_COLLEGE, false)

        return UserSettings(
            selectedClsId = clsId,
            theme = AppThemeOption.fromId(themeId),
            autoSyncFiveMinutes = autoSync,
            notifyChanges = notifyChanges,
            notifyExamsWeek = notifyExams,
            showZeroHour = showZeroHour,
            showCollegeClasses = showCollege
        )
    }

    private fun saveSettings(settings: UserSettings) {
        prefs.edit()
            .putInt(KEY_SELECTED_CLS_ID, settings.selectedClsId)
            .putString(KEY_THEME_ID, settings.theme.id)
            .putBoolean(KEY_AUTO_SYNC_5M, settings.autoSyncFiveMinutes)
            .putBoolean(KEY_NOTIFY_CHANGES, settings.notifyChanges)
            .putBoolean(KEY_NOTIFY_EXAMS_WEEK, settings.notifyExamsWeek)
            .putBoolean(KEY_SHOW_ZERO_HOUR, settings.showZeroHour)
            .putBoolean(KEY_SHOW_COLLEGE, settings.showCollegeClasses)
            .apply()
    }

    private fun isNetworkConnected(): Boolean {
        return try {
            val cm = appContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                ?: return false
            val activeNetwork = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(activeNetwork) ?: return false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        } catch (_: Throwable) {
            false
        }
    }

    private fun formatEpochTime(epochMillis: Long): String {
        if (epochMillis <= 0L) return ""
        return try {
            val sdf = SimpleDateFormat("HH:mm:ss (dd.MM)", Locale.getDefault())
            sdf.format(Date(epochMillis))
        } catch (_: Throwable) {
            ""
        }
    }

    companion object {
        private const val PREFS_NAME = "techniwhen_prefs"
        private const val KEY_SELECTED_CLS_ID = "selected_cls_id"
        private const val KEY_THEME_ID = "theme_id"
        private const val KEY_AUTO_SYNC_5M = "auto_sync_5m"
        private const val KEY_NOTIFY_CHANGES = "notify_changes"
        private const val KEY_NOTIFY_EXAMS_WEEK = "notify_exams_week"
        private const val KEY_SHOW_ZERO_HOUR = "show_zero_hour"
        private const val KEY_SHOW_COLLEGE = "show_college"
    }
}
