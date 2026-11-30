package com.techniwhen

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.core.content.ContextCompat
import com.techniwhen.data.TechniRepository
import com.techniwhen.notifications.NotificationHelper
import com.techniwhen.notifications.SyncScheduler
import com.techniwhen.ui.TechniWhenMainScreen
import com.techniwhen.ui.TechniWhenTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private lateinit var repository: TechniRepository

    private val requestNotificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ ->
            // Permission result handled gracefully
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        NotificationHelper.createChannels(applicationContext)
        requestNotificationPermissionIfNeeded()

        repository = TechniRepository(applicationContext)
        repository.startNetworkMonitor()
        SyncScheduler.scheduleFiveMinuteAlarm(
            applicationContext,
            repository.settingsFlow.value.autoSyncFiveMinutes
        )

        setContent {
            val settings by repository.settingsFlow.collectAsState()
            val bundle by repository.bundleFlow.collectAsState()
            val syncState by repository.syncStateFlow.collectAsState()
            val availableClasses by repository.availableClassesFlow.collectAsState()
            val coroutineScope = rememberCoroutineScope()

            // Initial network refresh + 5-minute periodic auto-refresh loop
            LaunchedEffect(Unit) {
                repository.refresh(forceNetwork = true)
                while (isActive) {
                    delay(5 * 60 * 1000L)
                    if (repository.settingsFlow.value.autoSyncFiveMinutes) {
                        repository.refresh(forceNetwork = true)
                    }
                }
            }

            // Keep background alarm in sync with user settings
            LaunchedEffect(settings.autoSyncFiveMinutes) {
                SyncScheduler.scheduleFiveMinuteAlarm(
                    applicationContext,
                    settings.autoSyncFiveMinutes
                )
            }

            TechniWhenTheme(themeOption = settings.theme) {
                TechniWhenMainScreen(
                    settings = settings,
                    bundle = bundle,
                    syncState = syncState,
                    availableClasses = availableClasses,
                    onSelectClass = { clsId ->
                        repository.selectClass(clsId)
                    },
                    onUpdateSettings = { transform ->
                        repository.updateSettings(transform)
                    },
                    onRefresh = {
                        coroutineScope.launch {
                            repository.refresh(forceNetwork = true)
                        }
                    },
                    onSendTestNotification = {
                        val currentBundle = bundle
                        val classDisplayName = availableClasses
                            .find { it.clsId == settings.selectedClsId }
                            ?.displayName
                            ?: currentBundle?.classDisplayName
                            ?: "יב'-2"
                        val sampleChange = currentBundle?.flatChanges?.firstOrNull()
                        val sampleExam = currentBundle?.exams?.firstOrNull()
                        NotificationHelper.sendTestNotifications(
                            context = applicationContext,
                            classDisplayName = classDisplayName,
                            sampleChange = sampleChange,
                            sampleExam = sampleExam
                        )
                    }
                )
            }
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                requestNotificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    override fun onDestroy() {
        if (::repository.isInitialized) {
            repository.stopNetworkMonitor()
        }
        super.onDestroy()
    }
}
