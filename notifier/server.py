"""TechniWhen Python Background Notification & Sync HTTP API Server."""

from __future__ import annotations

import json
import logging
import os
import signal
import sys
import urllib.parse
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Optional

# Support running both as `python -m notifier.server` and `python notifier/server.py`
if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from notifier.push_sender import PushSender
from notifier.schedule_checker import (
    BackgroundScheduler,
    ScheduleChecker,
    get_next_sync_info,
)
from notifier.storage import NotifierStorage
from notifier.vapid_keys import VapidKeyPair, load_or_create_vapid_keys

logger = logging.getLogger("techniwhen.notifier.server")

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8788
MAX_BODY_BYTES = 1024 * 1024  # 1 MiB


class NotifierApp:
    """Shared application state wired into the HTTP request handler."""

    def __init__(
        self,
        *,
        storage: Optional[NotifierStorage] = None,
        vapid_keys: Optional[VapidKeyPair] = None,
        push_sender: Optional[PushSender] = None,
        checker: Optional[ScheduleChecker] = None,
        scheduler: Optional[BackgroundScheduler] = None,
        schedule_api_base: Optional[str] = None,
        desktop_toast_enabled: Optional[bool] = None,
        poll_interval_seconds: float = 30.0,
    ) -> None:
        self.storage = storage or NotifierStorage()
        self.vapid_keys = vapid_keys or load_or_create_vapid_keys()
        self.push_sender = push_sender or PushSender(
            self.storage,
            self.vapid_keys,
            desktop_toast_enabled=desktop_toast_enabled,
        )
        self.checker = checker or ScheduleChecker(
            self.storage,
            self.push_sender,
            schedule_api_base=schedule_api_base,
        )
        self.scheduler = scheduler or BackgroundScheduler(
            self.checker,
            poll_interval_seconds=poll_interval_seconds,
        )

    def start_background(self) -> None:
        self.scheduler.start()

    def stop(self) -> None:
        self.scheduler.stop()
        self.storage.close()


class NotifierHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(
        self,
        server_address: tuple[str, int],
        handler_cls: type[BaseHTTPRequestHandler],
        app: NotifierApp,
    ) -> None:
        self.app = app
        super().__init__(server_address, handler_cls)


class NotifierRequestHandler(BaseHTTPRequestHandler):
    server: NotifierHTTPServer  # type: ignore[assignment]

    def log_message(self, format: str, *args: Any) -> None:
        logger.info("%s - %s", self.address_string(), format % args)

    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Max-Age", "86400")

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> tuple[Optional[dict[str, Any]], Optional[str]]:
        content_len_raw = self.headers.get("Content-Length")
        if not content_len_raw:
            return {}, None
        try:
            content_len = int(content_len_raw)
        except ValueError:
            return None, "Invalid Content-Length header"
        if content_len <= 0:
            return {}, None
        if content_len > MAX_BODY_BYTES:
            return None, "Request body too large"
        raw = self.rfile.read(content_len)
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except Exception as exc:
            return None, f"Invalid JSON body: {exc}"
        if not isinstance(parsed, dict):
            return None, "JSON body must be an object"
        return parsed, None

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self._send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        query = urllib.parse.parse_qs(parsed.query)
        app = self.server.app

        if path == "/api/push/health":
            self._send_json(
                HTTPStatus.OK,
                {"ok": True, "service": "techniwhen-python-notifier"},
            )
            return

        if path == "/api/push/vapid-public-key":
            self._send_json(
                HTTPStatus.OK,
                {"publicKey": app.vapid_keys.public_key},
            )
            return

        if path == "/api/push/status":
            client_id_param = (query.get("clientId") or [""])[0].strip()
            resolved_client = client_id_param or app.storage.get_primary_client_id()
            state = app.storage.get_app_state(resolved_client)

            sub_count = (
                app.storage.count_subscriptions(resolved_client)
                if client_id_param
                else app.storage.count_subscriptions()
            )
            next_info = get_next_sync_info(app.checker._now_fn())
            recent = app.storage.get_recent_notifications(
                limit=15,
                client_id=resolved_client if client_id_param else None,
            )

            self._send_json(
                HTTPStatus.OK,
                {
                    "ok": True,
                    "running": app.scheduler.is_running,
                    "desktopToastEnabled": app.push_sender.desktop_toast_enabled,
                    "subscriptionCount": sub_count,
                    "syncedClsId": int(state["cls_id"]) if state is not None else None,
                    "nextSyncLabel": next_info["nextSyncLabel"],
                    "lastSyncAt": state.get("last_sync_at") if state is not None else None,
                    "lastStatus": state.get("last_status") if state is not None else None,
                    "lastError": state.get("last_error") if state is not None else None,
                    "recentNotifications": recent,
                },
            )
            return

        self._send_json(
            HTTPStatus.NOT_FOUND,
            {"ok": False, "error": f"Not found: {path}"},
        )

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        app = self.server.app

        body, err = self._read_json_body()
        if err is not None or body is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": err})
            return

        if path == "/api/push/subscribe":
            client_id = str(body.get("clientId") or "default").strip() or "default"
            sub = body.get("subscription")
            if not isinstance(sub, dict):
                self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"ok": False, "error": "Missing subscription object"},
                )
                return
            endpoint = str(sub.get("endpoint") or "").strip()
            keys = sub.get("keys")
            p256dh = str(keys.get("p256dh") or "").strip() if isinstance(keys, dict) else ""
            auth = str(keys.get("auth") or "").strip() if isinstance(keys, dict) else ""
            if not endpoint or not p256dh or not auth:
                self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"ok": False, "error": "subscription.endpoint, keys.p256dh, and keys.auth are required"},
                )
                return

            settings = body.get("settings") if isinstance(body.get("settings"), dict) else None
            count = app.storage.upsert_subscription(
                client_id=client_id,
                endpoint=endpoint,
                p256dh=p256dh,
                auth=auth,
                settings=settings,
            )
            self._send_json(
                HTTPStatus.OK,
                {"ok": True, "subscriptionCount": count},
            )
            return

        if path == "/api/push/unsubscribe":
            endpoint = str(body.get("endpoint") or "").strip()
            if not endpoint:
                self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"ok": False, "error": "endpoint is required"},
                )
                return
            app.storage.delete_subscription(endpoint)
            self._send_json(HTTPStatus.OK, {"ok": True})
            return

        if path == "/api/push/delete-data":
            client_id_val = body.get("clientId")
            endpoint_val = body.get("endpoint")
            client_id = (
                str(client_id_val).strip()
                if isinstance(client_id_val, str) and client_id_val.strip()
                else None
            )
            endpoint = (
                str(endpoint_val).strip()
                if isinstance(endpoint_val, str) and endpoint_val.strip()
                else None
            )
            result = app.storage.delete_client_data(
                client_id=client_id,
                endpoint=endpoint,
            )
            self._send_json(
                HTTPStatus.OK,
                {
                    "ok": True,
                    "deletedSubscriptions": int(result["deletedSubscriptions"]),
                    "deletedState": int(result["deletedState"]),
                },
            )
            return

        if path == "/api/push/sync-settings":
            client_id = str(body.get("clientId") or "default").strip() or "default"
            settings = body.get("settings")
            if not isinstance(settings, dict):
                self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"ok": False, "error": "settings object is required"},
                )
                return
            updated = app.storage.sync_settings(client_id, settings)
            self._send_json(
                HTTPStatus.OK,
                {
                    "ok": True,
                    "clientId": updated["client_id"],
                    "syncedClsId": int(updated["cls_id"]),
                },
            )
            return

        if path == "/api/push/check-now":
            client_id_val = body.get("clientId")
            client_id = (
                str(client_id_val).strip()
                if isinstance(client_id_val, str) and client_id_val.strip()
                else None
            )
            force = bool(body.get("force", True))
            result = app.checker.check_client(client_id=client_id, force=force)
            self._send_json(HTTPStatus.OK, result)
            return

        if path == "/api/push/test":
            client_id_val = body.get("clientId")
            client_id = (
                str(client_id_val).strip()
                if isinstance(client_id_val, str) and client_id_val.strip()
                else None
            )
            delivery = app.push_sender.send_notification(
                title="בדיקת התראה — techniwhen",
                body="שירות ההתראות ברקע (Python) פעיל ומסונכרן עם המערכת שלך.",
                kind="test",
                tag="techniwhen-test",
                url="/",
                client_id=client_id,
                fallback_all_subscriptions=True,
            )
            web_sent = int(delivery["webPushSent"])
            web_failed = int(delivery["webPushFailed"])
            toast_sent = bool(delivery["desktopToastSent"])
            toast_err = delivery.get("desktopToastError")

            parts: list[str] = []
            if web_sent > 0:
                parts.append(f"נשלח Web Push ל-{web_sent} דפדפנים")
            elif web_failed > 0:
                parts.append(f"שליחת Web Push נכשלה ({web_failed})")
            if toast_sent:
                parts.append("נשלחה התראת Windows Desktop")
            elif app.push_sender.desktop_toast_enabled and toast_err:
                parts.append(f"התראת Windows נכשלה: {toast_err}")
            if not parts:
                parts.append("לא נמצאו מנויי דפדפן פעילים והתראות שולחן עבודה כבויות")

            ok = (web_sent > 0 or toast_sent) or (web_failed == 0 and not toast_err)
            self._send_json(
                HTTPStatus.OK,
                {
                    "ok": ok,
                    "webPushSent": web_sent,
                    "webPushFailed": web_failed,
                    "desktopToastSent": toast_sent,
                    "message": " • ".join(parts),
                },
            )
            return

        self._send_json(
            HTTPStatus.NOT_FOUND,
            {"ok": False, "error": f"Not found: {path}"},
        )


def create_server(
    *,
    host: Optional[str] = None,
    port: Optional[int] = None,
    app: Optional[NotifierApp] = None,
    start_scheduler: bool = True,
) -> NotifierHTTPServer:
    resolved_host = host if host is not None else os.environ.get("HOST", DEFAULT_HOST)
    resolved_port = (
        port
        if port is not None
        else int(os.environ.get("PORT", str(DEFAULT_PORT)))
    )
    notifier_app = app or NotifierApp()
    if start_scheduler:
        notifier_app.start_background()
    return NotifierHTTPServer(
        (resolved_host, resolved_port),
        NotifierRequestHandler,
        notifier_app,
    )


def configure_logging(log_file: Optional[Path] = None) -> None:
    handlers: list[logging.Handler] = []
    if log_file is not None:
        log_file.parent.mkdir(parents=True, exist_ok=True)
        handlers.append(logging.FileHandler(str(log_file), encoding="utf-8"))
    if sys.stderr is not None and log_file is None:
        handlers.append(logging.StreamHandler(sys.stderr))
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        handlers=handlers or None,
    )


def run_server(*, log_file: Optional[Path] = None) -> None:
    configure_logging(log_file=log_file)
    httpd = create_server(start_scheduler=True)
    host, port = httpd.server_address[:2]
    logger.info(
        "TechniWhen Python Notifier listening on http://%s:%s (API base: %s, Desktop Toast: %s)",
        host,
        port,
        httpd.app.checker.schedule_api_base,
        httpd.app.push_sender.desktop_toast_enabled,
    )

    def _handle_signal(signum: int, _frame: Any) -> None:
        logger.info("Received signal %s, shutting down...", signum)
        httpd.shutdown()

    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            signal.signal(sig, _handle_signal)
        except Exception:
            pass

    try:
        httpd.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
        httpd.app.stop()
        logger.info("TechniWhen Python Notifier stopped cleanly.")


if __name__ == "__main__":
    run_server()
