const CACHE_VERSION = 'techniwhen-v3.0.1-sketchbook';
const APP_SHELL_CACHE = `${CACHE_VERSION}-shell`;
const API_CACHE = `${CACHE_VERSION}-api`;

const PERIODIC_SYNC_TAG = 'techniwhen-schedule-sync';
const ONESHOT_SYNC_TAG = 'techniwhen-retry-sync';
const BG_CHANNEL_NAME = 'techniwhen-bg';

const IDB_NAME = 'techniwhen-bg-db';
const IDB_VERSION = 1;
const IDB_STORE = 'state';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon.png',
  '/fonts/playpen-sans-hebrew-hebrew-wght-normal.woff2',
  '/fonts/playpen-sans-hebrew-latin-wght-normal.woff2',
  '/fonts/gveret-levin-hebrew-400-normal.woff2',
  '/fonts/gveret-levin-latin-400-normal.woff2',
];

const LASHON_OLIM_RE =
  /לשון[\s\S]*עולים|עולים[\s\S]*לשון|עברית\s*לעולים|(?:^|[\s"״'׳\-–—(])עולים(?:$|[\s"״'׳\-–—),.!])/i;
const PHYSICS_RE = /פי[זס]יקה/i;
const PHYSICS_1_BAGRUT_RE = /פי[זס]יקה\s*[-–—]?\s*בגרות\s*1\s*יח/i;
const UNIT_LEVEL_RE =
  /(?:^|[\s\-–—(])([1-5])\s*(?:יח["״׳']?ל|יחל|יח['׳]|יחידות)(?:$|[\s\-–—),.!])/;

/* ---------------- IndexedDB Shared State (SW <-> App) ---------------- */

function openBgDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

async function idbGet(key) {
  try {
    const db = await openBgDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
      tx.onabort = () => db.close();
    });
  } catch {
    return undefined;
  }
}

async function idbSet(key, value) {
  try {
    const db = await openBgDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error || new Error('IDB abort'));
      };
    });
  } catch {
    // Best-effort persistence
  }
}

/* ---------------- Battery-Saving Sync Window & Subject Filtering ---------------- */

function shouldRunBgWindow(now, lastEveningSyncDate) {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateKey = `${yyyy}-${mm}-${dd}`;
  const totalMinutes = now.getHours() * 60 + now.getMinutes();

  if (totalMinutes >= 6 * 60 && totalMinutes <= 17 * 60 + 15) {
    return { allowed: true, isEveningSlot: false, dateKey, reason: 'daytime-window' };
  }
  if (totalMinutes >= 22 * 60 && totalMinutes < 23 * 60) {
    if (lastEveningSyncDate === dateKey) {
      return { allowed: false, isEveningSlot: true, dateKey, reason: 'evening-already-synced' };
    }
    return { allowed: true, isEveningSlot: true, dateKey, reason: 'evening-22-slot' };
  }
  return { allowed: false, isEveningSlot: false, dateKey, reason: 'quiet-hours' };
}

function normalizeSubjectKeySw(raw) {
  return String(raw || '')
    .replace(/\u00a0/g, ' ')
    .replace(/פיזיקה/g, 'פיסיקה')
    .replace(UNIT_LEVEL_RE, ' ')
    .replace(/[-–—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function shouldIncludeSubjectSw(subjectText, filters, extraText) {
  if (!filters) return true;
  const combined = `${subjectText || ''} ${extraText || ''}`;
  const isLashonOlim = LASHON_OLIM_RE.test(combined);
  if (isLashonOlim && !filters.includeLashonOlim) return false;

  const isPhysics = PHYSICS_RE.test(combined);
  const unitMatch = combined.match(UNIT_LEVEL_RE);
  const unitLevel = unitMatch ? unitMatch[1] : null;
  const isPhysics5 = isPhysics && !PHYSICS_1_BAGRUT_RE.test(combined) && unitLevel === '5';
  if (isPhysics5 && !filters.includePhysics5) return false;

  const baseKey = normalizeSubjectKeySw(subjectText || extraText);
  if (Array.isArray(filters.hiddenSubjects) && filters.hiddenSubjects.length > 0) {
    for (const h of filters.hiddenSubjects) {
      if (h && baseKey.includes(String(h).toLowerCase())) {
        return false;
      }
    }
  }

  if (unitLevel && filters.unitLevels && typeof filters.unitLevels === 'object') {
    for (const [subjKey, selectedLevel] of Object.entries(filters.unitLevels)) {
      if (!selectedLevel || selectedLevel === 'all') continue;
      if (baseKey.includes(String(subjKey).toLowerCase())) {
        if (String(selectedLevel) !== String(unitLevel)) return false;
      }
    }
  }

  return true;
}

function getDaysUntilIsoSw(isoDate, now) {
  if (!isoDate || typeof isoDate !== 'string') return 999;
  const parts = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return 999;
  const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

async function broadcastToClients(payload) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(BG_CHANNEL_NAME);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Fallback to postMessage on window clients
  }
  try {
    const windowClients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });
    for (const client of windowClients) {
      client.postMessage(payload);
    }
  } catch {
    // Ignore
  }
}

async function updateAppBadge(count) {
  try {
    if (self.navigator && typeof self.navigator.setAppBadge === 'function') {
      if (count > 0) {
        await self.navigator.setAppBadge(count);
      } else if (typeof self.navigator.clearAppBadge === 'function') {
        await self.navigator.clearAppBadge();
      }
    }
  } catch {
    // App Badging API unsupported
  }
}

/* ---------------- Core Background Sync Runner ---------------- */

async function runBackgroundScheduleSync({
  source = 'periodic',
  force = false,
  suppressNotifications = false,
} = {}) {
  const now = new Date();
  const settings = (await idbGet('settings')) || {
    selectedClsId: 24,
    notifyChanges: true,
    notifyExamsWeek: true,
    backgroundSyncEnabled: true,
    subjectFilters: {
      unitLevels: {},
      includeLashonOlim: false,
      includePhysics5: true,
      hiddenSubjects: [],
    },
  };

  const clsId = Number(settings.selectedClsId) || 24;

  if (!force && settings.backgroundSyncEnabled === false) {
    const record = {
      timestamp: now.toISOString(),
      status: 'skipped_window',
      clsId,
      newChangesCount: 0,
      newExamsCount: 0,
      reason: 'disabled',
      source,
    };
    await idbSet('lastBgSync', record);
    return record;
  }

  const lastEveningSyncDate = await idbGet('lastEveningSyncDate');
  const windowCheck = shouldRunBgWindow(now, lastEveningSyncDate);

  if (!force && !windowCheck.allowed) {
    const record = {
      timestamp: now.toISOString(),
      status: 'skipped_window',
      clsId,
      newChangesCount: 0,
      newExamsCount: 0,
      reason: windowCheck.reason,
      source,
    };
    await idbSet('lastBgSync', record);
    return record;
  }

  try {
    const apiUrl = `/api/schedule?cls=${encodeURIComponent(clsId)}&fresh=1`;
    const response = await fetch(apiUrl, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const bundle = await response.clone().json();

    // Update API cache so offline page opens instantaneously with fresh background data
    try {
      const apiCache = await caches.open(API_CACHE);
      await apiCache.put(`/api/schedule?cls=${encodeURIComponent(clsId)}`, response.clone());
    } catch {
      // Ignore cache put errors
    }

    await idbSet(`bundle_${clsId}`, bundle);
    if (windowCheck.isEveningSlot) {
      await idbSet('lastEveningSyncDate', windowCheck.dateKey);
    }

    // Diff changes & exams against shared IDB sets
    const seenChangesArr = await idbGet('seenChangeIds');
    const isInitialSeed = seenChangesArr === undefined;
    const seenChanges = new Set(Array.isArray(seenChangesArr) ? seenChangesArr : []);

    const rawChanges = Array.isArray(bundle.changes) ? bundle.changes : [];
    const filteredChanges = rawChanges.filter((ch) =>
      shouldIncludeSubjectSw(ch.subject || ch.rawText, settings.subjectFilters, ch.rawText),
    );

    const newChanges = [];
    for (const ch of filteredChanges) {
      if (ch && ch.id && !seenChanges.has(ch.id)) {
        seenChanges.add(ch.id);
        if (!isInitialSeed) {
          newChanges.push(ch);
        }
      }
    }
    await idbSet('seenChangeIds', Array.from(seenChanges).slice(-200));

    const notifiedExamsArr = (await idbGet('notifiedExamIds')) || [];
    const notifiedExams = new Set(Array.isArray(notifiedExamsArr) ? notifiedExamsArr : []);
    const rawExams = Array.isArray(bundle.exams) ? bundle.exams : [];
    const filteredExams = rawExams.filter((ex) =>
      shouldIncludeSubjectSw(
        ex.inferredSubject || ex.title,
        settings.subjectFilters,
        `${ex.title || ''} ${ex.subject || ''}`,
      ),
    );

    const upcomingNewExams = [];
    for (const ex of filteredExams) {
      const days = getDaysUntilIsoSw(ex.isoDate, now);
      if (days >= 0 && days <= 7 && ex.id && !notifiedExams.has(ex.id)) {
        notifiedExams.add(ex.id);
        upcomingNewExams.push({ exam: ex, days });
      }
    }
    await idbSet('notifiedExamIds', Array.from(notifiedExams).slice(-200));

    // Fire native OS notifications directly from Service Worker when permitted
    const canNotify =
      !suppressNotifications &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted';

    if (canNotify && settings.notifyChanges !== false && newChanges.length > 0) {
      const first = newChanges[0];
      const kindHe =
        first.type === 'cancellation' ? 'ביטול במערכת שעות' : 'החלפת מורה';
      const title =
        newChanges.length === 1
          ? first.type === 'cancellation'
            ? 'שיעור מבוטל במערכת'
            : `${kindHe} — ${first.subject || first.teacher}`
          : `${newChanges.length} שינויים חדשים במערכת`;
      const body =
        newChanges.length === 1
          ? `${first.date} • שעה ${first.hour} (${first.startTime})${
              first.type === 'substitution' && first.substituteTeacher
                ? ` • מילוי מקום: ${first.substituteTeacher}`
                : ''
            }`
          : `נמצאו ${newChanges.length} עדכונים חדשים ב-${first.date}`;

      await self.registration.showNotification(title, {
        body,
        tag: `bg-change-${first.id}`,
        icon: '/icons/icon-192.png',
        badge: '/icons/favicon.png',
        dir: 'rtl',
        lang: 'he',
        data: { url: '/?tab=changes' },
      });
    }

    if (canNotify && settings.notifyExamsWeek !== false && upcomingNewExams.length > 0) {
      const { exam: first, days } = upcomingNewExams[0];
      const whenHe = days === 0 ? 'היום' : days === 1 ? 'מחר' : `בעוד ${days} ימים`;
      await self.registration.showNotification(
        `מבחן קרוב ${whenHe}: ${first.inferredSubject || first.subject}`,
        {
          body: `${first.dayOfWeek} ${first.date} • ${first.startTime}–${first.endTime}${
            first.room ? ` • ${first.room}` : ''
          }`,
          tag: `bg-exam-${first.id}`,
          icon: '/icons/icon-192.png',
          badge: '/icons/favicon.png',
          dir: 'rtl',
          lang: 'he',
          data: { url: '/?tab=exams' },
        },
      );
    }

    const totalNewAlerts = newChanges.length + upcomingNewExams.length;
    if (!suppressNotifications && totalNewAlerts > 0) {
      await updateAppBadge(totalNewAlerts);
    }

    const record = {
      timestamp: now.toISOString(),
      status: 'ok',
      clsId,
      newChangesCount: newChanges.length,
      newExamsCount: upcomingNewExams.length,
      lastUpdated: bundle.lastUpdated || '',
      source,
    };
    await idbSet('lastBgSync', record);

    await broadcastToClients({
      type: 'BG_SYNC_COMPLETE',
      record,
      bundle,
    });

    return record;
  } catch (err) {
    const record = {
      timestamp: now.toISOString(),
      status: 'error',
      clsId,
      newChangesCount: 0,
      newExamsCount: 0,
      reason: err && err.message ? err.message : 'network-error',
      source,
    };
    await idbSet('lastBgSync', record);
    return record;
  }
}

/* ---------------- Lifecycle Events ---------------- */

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== APP_SHELL_CACHE && key !== API_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/* ---------------- Network Interception ---------------- */

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache or intercept live Push service endpoints
  if (url.pathname.startsWith('/api/push/')) return;

  // API requests: Network-first with cache fallback so offline mode always shows last saved schedule
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse.ok) {
            const copy = networkResponse.clone();
            const canonicalUrl = new URL(url.pathname, url.origin);
            if (url.searchParams.has('cls')) {
              canonicalUrl.searchParams.set('cls', url.searchParams.get('cls'));
            }
            caches.open(API_CACHE).then((cache) => cache.put(canonicalUrl.toString(), copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const canonicalUrl = new URL(url.pathname, url.origin);
          if (url.searchParams.has('cls')) {
            canonicalUrl.searchParams.set('cls', url.searchParams.get('cls'));
          }
          const cached =
            (await caches.match(request)) || (await caches.match(canonicalUrl.toString()));
          if (cached) return cached;
          return new Response(
            JSON.stringify({ error: 'Offline and no cached data available' }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
            },
          );
        }),
    );
    return;
  }

  // Navigation requests (SPA): Network-first with fallback to cached index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html');
          return cached || caches.match('/');
        }),
    );
    return;
  }

  // Static assets (JS, CSS, icons, fonts): Stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    }),
  );
});

/* ---------------- Background Sync, Periodic Sync & Push ---------------- */

self.addEventListener('periodicsync', (event) => {
  if (event.tag === PERIODIC_SYNC_TAG) {
    event.waitUntil(runBackgroundScheduleSync({ source: 'periodic', force: false }));
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === ONESHOT_SYNC_TAG) {
    event.waitUntil(runBackgroundScheduleSync({ source: 'oneshot', force: true }));
  }
});

self.addEventListener('push', (event) => {
  const payload = {
    title: 'techniwhen — עדכון חדש',
    body: 'התקבל עדכון חדש במערכת השעות.',
    tag: 'techniwhen-push',
    url: '/',
    badgeCount: undefined,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.title === 'string' && parsed.title.trim()) {
          payload.title = parsed.title.trim();
        }
        if (typeof parsed.body === 'string' && parsed.body.trim()) {
          payload.body = parsed.body.trim();
        }
        if (typeof parsed.tag === 'string' && parsed.tag.trim()) {
          payload.tag = parsed.tag.trim();
        }
        if (typeof parsed.url === 'string' && parsed.url.trim()) {
          payload.url = parsed.url.trim();
        }
        if (typeof parsed.badgeCount === 'number' && Number.isFinite(parsed.badgeCount)) {
          payload.badgeCount = Math.max(0, Math.floor(parsed.badgeCount));
        }
      }
    } catch {
      try {
        const rawText = event.data.text();
        if (rawText && rawText.trim()) {
          payload.body = rawText.trim();
        }
      } catch {
        // Use fallback payload
      }
    }
  }

  // Always show the notification immediately without waiting on network refresh
  const showPromise = self.registration.showNotification(payload.title, {
    body: payload.body,
    tag: payload.tag,
    icon: '/icons/icon-192.png',
    badge: '/icons/favicon.png',
    dir: 'rtl',
    lang: 'he',
    data: { url: payload.url },
  });

  const tasks = [showPromise];
  if (typeof payload.badgeCount === 'number') {
    tasks.push(updateAppBadge(payload.badgeCount));
  }
  // Refresh schedule cache in parallel without blocking or duplicating notifications
  tasks.push(
    runBackgroundScheduleSync({
      source: 'push',
      force: true,
      suppressNotifications: true,
    }),
  );

  event.waitUntil(Promise.allSettled(tasks));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/') || '/';
  const fullTargetUrl = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    Promise.allSettled([
      updateAppBadge(0),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then(async (clientList) => {
          for (const client of clientList) {
            if ('focus' in client) {
              await client.focus();
              try {
                client.postMessage({ type: 'NOTIFICATION_NAVIGATE', url: targetUrl });
              } catch {
                // Best-effort SPA tab hint
              }
              if ('navigate' in client && client.url !== fullTargetUrl) {
                try {
                  await client.navigate(fullTargetUrl);
                } catch {
                  // Ignore if browser blocks navigate on current client state
                }
              }
              return client;
            }
          }
          if (self.clients.openWindow) {
            return self.clients.openWindow(fullTargetUrl);
          }
          return undefined;
        }),
    ]),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'TRIGGER_BG_SYNC') {
    const replyPort = event.ports && event.ports[0];
    event.waitUntil(
      runBackgroundScheduleSync({
        source: data.source || 'manual',
        force: data.force !== false,
      }).then((record) => {
        if (replyPort) {
          replyPort.postMessage({ type: 'BG_SYNC_RESULT', record });
        }
      }),
    );
  }
});
