"""Dual notification delivery: RFC-8291/8292 Web Push + Windows WinRT Desktop Toast."""

from __future__ import annotations

import base64
import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable, Optional
from xml.sax.saxutils import escape as xml_escape

from py_vapid import Vapid
from pywebpush import WebPushException, webpush

from .storage import NotifierStorage
from .vapid_keys import VapidKeyPair

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ICON_PATH = REPO_ROOT / "assets" / "icons" / "icon_preview.png"
WINDOWS_TOAST_AUMID = (
    r"{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe"
)


def is_desktop_toast_enabled() -> bool:
    """Returns whether native Windows desktop toast notifications are enabled."""
    raw = os.environ.get("ENABLE_DESKTOP_TOAST")
    if raw is not None and raw.strip() != "":
        val = raw.strip().lower()
        return val in ("1", "true", "yes", "on")
    return sys.platform == "win32"


def build_windows_toast_xml(
    title: str,
    body: str,
    icon_path: Optional[Path] = None,
) -> str:
    """Builds a WinRT ToastGeneric XML payload with escaped Hebrew/UTF-8 text."""
    safe_title = xml_escape(title or "techniwhen")
    safe_body = xml_escape(body or "")

    image_xml = ""
    resolved_icon = icon_path if icon_path is not None else DEFAULT_ICON_PATH
    if resolved_icon and resolved_icon.exists():
        icon_uri = resolved_icon.resolve().as_uri()
        image_xml = (
            f'<image placement="appLogoOverride" hint-crop="circle" '
            f'src="{xml_escape(icon_uri)}" />'
        )

    return (
        '<toast launch="techniwhen">'
        "<visual>"
        '<binding template="ToastGeneric">'
        f"{image_xml}"
        f"<text>{safe_title}</text>"
        f"<text>{safe_body}</text>"
        "</binding>"
        "</visual>"
        '<audio src="ms-winsoundevent:Notification.Default" />'
        "</toast>"
    )


def send_windows_desktop_toast(
    title: str,
    body: str,
    icon_path: Optional[Path] = None,
    timeout: float = 8.0,
) -> tuple[bool, Optional[str]]:
    """Dispatches a native Windows 10/11 WinRT toast notification without flashing a window."""
    if sys.platform != "win32":
        return False, "Desktop toast is only supported on Windows"

    toast_xml = build_windows_toast_xml(title, body, icon_path=icon_path)
    xml_b64 = base64.b64encode(toast_xml.encode("utf-8")).decode("ascii")

    ps_script = (
        "$ErrorActionPreference = 'Stop'\n"
        "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null\n"
        "[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null\n"
        f"$xmlBytes = [Convert]::FromBase64String('{xml_b64}')\n"
        "$xmlText = [System.Text.Encoding]::UTF8.GetString($xmlBytes)\n"
        "$doc = New-Object Windows.Data.Xml.Dom.XmlDocument\n"
        "$doc.LoadXml($xmlText)\n"
        "$toast = New-Object Windows.UI.Notifications.ToastNotification $doc\n"
        f"$notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{WINDOWS_TOAST_AUMID}')\n"
        "$notifier.Show($toast)\n"
    )
    encoded_cmd = base64.b64encode(ps_script.encode("utf-16-le")).decode("ascii")

    creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        proc = subprocess.run(
            [
                "powershell.exe",
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-EncodedCommand",
                encoded_cmd,
            ],
            capture_output=True,
            text=True,
            timeout=timeout,
            creationflags=creationflags,
        )
        if proc.returncode == 0:
            return True, None
        stderr = (proc.stderr or proc.stdout or f"exit {proc.returncode}").strip()
        return False, stderr[:300]
    except Exception as exc:
        return False, str(exc)[:300]


class PushSender:
    """Delivers notifications via RFC-8291/8292 Web Push and optional Windows Desktop Toasts."""

    def __init__(
        self,
        storage: NotifierStorage,
        vapid_keys: VapidKeyPair,
        *,
        desktop_toast_enabled: Optional[bool] = None,
        webpush_fn: Optional[Callable[..., Any]] = None,
        toast_fn: Optional[Callable[[str, str], tuple[bool, Optional[str]]]] = None,
    ) -> None:
        self.storage = storage
        self.vapid_keys = vapid_keys
        self.desktop_toast_enabled = (
            is_desktop_toast_enabled()
            if desktop_toast_enabled is None
            else bool(desktop_toast_enabled)
        )
        self._webpush_fn = webpush_fn or webpush
        self._toast_fn = toast_fn or (lambda t, b: send_windows_desktop_toast(t, b))
        self._vapid_obj = Vapid.from_pem(
            self.vapid_keys.private_key_pem.encode("utf-8")
        )

    def send_web_push_to_subscription(
        self,
        subscription: dict[str, Any],
        payload: dict[str, Any],
    ) -> tuple[bool, bool, Optional[str]]:
        """
        Sends a Web Push message to one subscription.
        Returns (success, pruned, error_message).
        Automatically deletes expired 404/410 subscriptions from SQLite.
        """
        endpoint = str(subscription.get("endpoint") or "")
        keys = subscription.get("keys") or {}
        sub_info = {
            "endpoint": endpoint,
            "keys": {
                "p256dh": str(keys.get("p256dh") or ""),
                "auth": str(keys.get("auth") or ""),
            },
        }
        data_json = json.dumps(payload, ensure_ascii=False)
        try:
            self._webpush_fn(
                subscription_info=sub_info,
                data=data_json,
                vapid_private_key=self._vapid_obj,
                vapid_claims={"sub": self.vapid_keys.subject},
                ttl=3600,
                timeout=12,
            )
            self.storage.record_subscription_error(endpoint, None)
            return True, False, None
        except WebPushException as exc:
            status_code = (
                exc.response.status_code if exc.response is not None else None
            )
            err_msg = str(exc)[:300]
            if status_code in (404, 410):
                self.storage.delete_subscription(endpoint)
                return False, True, f"Expired subscription ({status_code}) pruned"
            self.storage.record_subscription_error(endpoint, err_msg)
            return False, False, err_msg
        except Exception as exc:
            err_msg = str(exc)[:300]
            self.storage.record_subscription_error(endpoint, err_msg)
            return False, False, err_msg

    def send_notification(
        self,
        *,
        title: str,
        body: str,
        kind: str = "update",
        tag: str = "techniwhen-push",
        url: str = "/",
        badge_count: int = 1,
        client_id: Optional[str] = None,
        fallback_all_subscriptions: bool = False,
    ) -> dict[str, Any]:
        """Sends a notification via both Web Push and Windows Desktop Toast (if enabled)."""
        payload = {
            "title": title,
            "body": body,
            "tag": tag,
            "url": url,
            "kind": kind,
            "badgeCount": badge_count,
        }

        subs = self.storage.list_subscriptions(client_id=client_id)
        if not subs and client_id and fallback_all_subscriptions:
            subs = self.storage.list_subscriptions(client_id=None)

        web_push_sent = 0
        web_push_failed = 0
        pruned = 0

        for sub in subs:
            ok, was_pruned, err = self.send_web_push_to_subscription(sub, payload)
            if ok:
                web_push_sent += 1
            else:
                web_push_failed += 1
                if was_pruned:
                    pruned += 1
            self.storage.log_notification(
                kind=kind,
                title=title,
                body=body,
                delivery_method="web_push",
                success=ok,
                client_id=sub.get("client_id") or client_id,
                error=err,
            )

        desktop_toast_sent = False
        desktop_toast_error: Optional[str] = None
        if self.desktop_toast_enabled:
            toast_ok, toast_err = self._toast_fn(title, body)
            desktop_toast_sent = bool(toast_ok)
            desktop_toast_error = toast_err
            self.storage.log_notification(
                kind=kind,
                title=title,
                body=body,
                delivery_method="desktop_toast",
                success=desktop_toast_sent,
                client_id=client_id,
                error=desktop_toast_error,
            )

        return {
            "webPushSent": web_push_sent,
            "webPushFailed": web_push_failed,
            "prunedSubscriptions": pruned,
            "desktopToastSent": desktop_toast_sent,
            "desktopToastError": desktop_toast_error,
        }
