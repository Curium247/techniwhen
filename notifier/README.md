# TechniWhen Python Background Notification & Sync Service

A lightweight, zero-bloat Python 3 background service that keeps **techniwhen** synced on a battery-saving schedule and delivers real notifications even when all browser tabs are closed:

- **RFC-8291/8292 Web Push** (`pywebpush`) for Chrome, Edge, Firefox, and Android/iOS PWAs
- **Native Windows Desktop Toast Notifications** (WinRT `ToastNotificationManager`) when running locally on Windows
- **Battery-Saving Scheduler**: checks every **30 minutes** strictly between **06:00–17:00** (with 15-minute grace through `17:15`) **plus once at 22:00**; silent `17:16–21:59` and `23:00–05:59`
- **Full Subject Filter Parity**: syncs `selectedClsId`, `unitLevels` (`יח"ל`), `includeLashonOlim`, `includePhysics5`, and `hiddenSubjects` from the web app into SQLite (`notifier/data/techniwhen_notifier.db`)

---

## 1. Local Setup

```powershell
python -m venv notifier\.venv
notifier\.venv\Scripts\pip install -r notifier\requirements.txt
```

### Run in Foreground (for testing & logs)

```powershell
notifier\.venv\Scripts\python.exe -m notifier.server
```

Default URL: `http://127.0.0.1:8788` (talks to the local web schedule API at `http://127.0.0.1:8787` by default, with automatic fallback to `https://techni.shahaf.site` and local SQLite cache).

### Run Tests

```powershell
notifier\.venv\Scripts\pytest.exe notifier\tests\test_notifier.py -v
```

---

## 2. Silent Background Run on Windows

Start silently with no console window (via `pythonw.exe`, logging to `notifier/data/notifier.log`):

```powershell
notifier\start_background.cmd
```

Stop the background service:

```powershell
notifier\stop_background.cmd
```

---

## 3. Cloud / Server Hosting (Linux, Docker, Render, Railway, Fly.io, VPS)

Configure via environment variables:

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind address (set to `0.0.0.0` for container/cloud hosting) |
| `PORT` | `8788` | HTTP port |
| `SCHEDULE_API_BASE` | `http://127.0.0.1:8787` | Base URL of the TechniWhen schedule API (e.g. your Cloudflare Worker URL) |
| `FALLBACK_SCHEDULE_API_BASE` | *(unset)* | Optional secondary schedule API base URL |
| `VAPID_PUBLIC_KEY` | *(auto-generated)* | Uncompressed URL-safe base64 EC P-256 public key (87 chars) |
| `VAPID_PRIVATE_KEY` | *(auto-generated)* | EC P-256 private key (43-char base64url raw scalar or PKCS8 PEM) |
| `VAPID_SUBJECT` | `mailto:curium@users.noreply.github.com` | VAPID `sub` contact URI |
| `ENABLE_DESKTOP_TOAST` | `1` on Windows, `0` on Linux/macOS | Enable/disable native Windows desktop toasts |
| `NOTIFIER_DATA_DIR` | `notifier/data` | Directory for SQLite DB (`techniwhen_notifier.db`) and `vapid_keys.json` |

---

## 4. HTTP API Contract

| Method & Path | Description |
| --- | --- |
| `GET /api/push/health` | Health check (`{"ok": true, "service": "techniwhen-python-notifier"}`) |
| `GET /api/push/vapid-public-key` | Returns `{"publicKey": "<87-char-base64url>"}` for `pushManager.subscribe` |
| `GET /api/push/status?clientId=...` | Live scheduler status, subscription count, synced class, next sync label, and recent notifications |
| `POST /api/push/subscribe` | Registers a browser `PushSubscription` (`endpoint`, `keys.p256dh`, `keys.auth`) + optional `settings` |
| `POST /api/push/unsubscribe` | Removes a subscription by `endpoint` |
| `POST /api/push/sync-settings` | Syncs `selectedClsId`, `subjectFilters`, and notification toggles from the web app |
| `POST /api/push/check-now` | Triggers an immediate schedule check cycle (`{ clientId?, force?: true }`) |
| `POST /api/push/test` | Sends a test notification immediately via both Web Push and Windows Desktop Toast |
