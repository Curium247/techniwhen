"""Thread-safe SQLite persistence for TechniWhen background notifier."""

from __future__ import annotations

import copy
import json
import os
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

NOTIFIER_ROOT = Path(__file__).resolve().parent

DEFAULT_SUBJECT_FILTERS: dict[str, Any] = {
    "unitLevels": {},
    "includeLashonOlim": False,
    "includePhysics5": True,
    "hiddenSubjects": [],
}

DEFAULT_SETTINGS: dict[str, Any] = {
    "selectedClsId": 24,
    "notifyChanges": True,
    "notifyExamsWeek": True,
    "backgroundSyncEnabled": True,
    "subjectFilters": copy.deepcopy(DEFAULT_SUBJECT_FILTERS),
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def normalize_settings(raw: Optional[dict[str, Any]]) -> dict[str, Any]:
    """Normalizes incoming web app settings into a consistent structure."""
    src = raw if isinstance(raw, dict) else {}
    raw_filters = src.get("subjectFilters")
    filters_src = raw_filters if isinstance(raw_filters, dict) else {}

    unit_levels_raw = filters_src.get("unitLevels")
    unit_levels: dict[str, str] = {}
    if isinstance(unit_levels_raw, dict):
        for k, v in unit_levels_raw.items():
            if isinstance(k, str) and v is not None:
                unit_levels[k] = str(v)

    hidden_raw = filters_src.get("hiddenSubjects")
    hidden_subjects = (
        [str(item) for item in hidden_raw if isinstance(item, str) and item.strip()]
        if isinstance(hidden_raw, list)
        else []
    )

    try:
        cls_id = int(src.get("selectedClsId", DEFAULT_SETTINGS["selectedClsId"]))
        if cls_id <= 0:
            cls_id = int(DEFAULT_SETTINGS["selectedClsId"])
    except (TypeError, ValueError):
        cls_id = int(DEFAULT_SETTINGS["selectedClsId"])

    raw_reminder_days = src.get("examReminderDays")
    reminder_days: Optional[list[int]] = None
    if isinstance(raw_reminder_days, list):
        cleaned = sorted(
            {
                int(d)
                for d in raw_reminder_days
                if isinstance(d, (int, float)) and not isinstance(d, bool) and 0 <= int(d) <= 14
            },
            reverse=True,
        )
        if cleaned:
            reminder_days = cleaned

    normalized: dict[str, Any] = {
        "selectedClsId": cls_id,
        "notifyChanges": bool(src.get("notifyChanges", True)),
        "notifyExamsWeek": bool(src.get("notifyExamsWeek", True)),
        "backgroundSyncEnabled": bool(src.get("backgroundSyncEnabled", True)),
        "subjectFilters": {
            "unitLevels": unit_levels,
            "includeLashonOlim": bool(filters_src.get("includeLashonOlim", False)),
            "includePhysics5": bool(filters_src.get("includePhysics5", True)),
            "hiddenSubjects": hidden_subjects,
        },
    }
    if reminder_days is not None:
        normalized["examReminderDays"] = reminder_days
    return normalized


def _default_db_path() -> Path:
    explicit = os.environ.get("NOTIFIER_DB_PATH")
    if explicit:
        return Path(explicit)
    data_dir = os.environ.get("NOTIFIER_DATA_DIR")
    base_dir = Path(data_dir) if data_dir else (NOTIFIER_ROOT / "data")
    return base_dir / "techniwhen_notifier.db"


class NotifierStorage:
    """SQLite storage layer for Web Push subscriptions, sync state, and notification logs."""

    def __init__(self, db_path: Optional[Path] = None) -> None:
        self.db_path = Path(db_path) if db_path is not None else _default_db_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(
            str(self.db_path),
            check_same_thread=False,
            timeout=15.0,
        )
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            self._conn.execute("PRAGMA journal_mode=WAL;")
            self._conn.execute("PRAGMA synchronous=NORMAL;")
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS subscriptions (
                    endpoint TEXT PRIMARY KEY,
                    p256dh TEXT NOT NULL,
                    auth TEXT NOT NULL,
                    client_id TEXT NOT NULL,
                    cls_id INTEGER NOT NULL DEFAULT 24,
                    settings_json TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    last_error TEXT
                );

                CREATE INDEX IF NOT EXISTS idx_subscriptions_client_id
                    ON subscriptions(client_id);

                CREATE TABLE IF NOT EXISTS app_state (
                    client_id TEXT PRIMARY KEY,
                    cls_id INTEGER NOT NULL DEFAULT 24,
                    settings_json TEXT NOT NULL DEFAULT '{}',
                    seen_change_ids_json TEXT NOT NULL DEFAULT '[]',
                    notified_exam_ids_json TEXT NOT NULL DEFAULT '[]',
                    has_seeded INTEGER NOT NULL DEFAULT 0,
                    last_evening_sync_date TEXT,
                    last_sync_at TEXT,
                    last_status TEXT,
                    last_error TEXT,
                    last_updated TEXT,
                    cached_bundle_json TEXT
                );

                CREATE TABLE IF NOT EXISTS notification_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    sent_at TEXT NOT NULL,
                    client_id TEXT,
                    kind TEXT NOT NULL,
                    title TEXT NOT NULL,
                    body TEXT NOT NULL,
                    delivery_method TEXT NOT NULL,
                    success INTEGER NOT NULL,
                    error TEXT
                );
                """
            )
            self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    # ---------------- Subscriptions ----------------

    def upsert_subscription(
        self,
        client_id: str,
        endpoint: str,
        p256dh: str,
        auth: str,
        settings: Optional[dict[str, Any]] = None,
    ) -> int:
        now = utc_now_iso()
        clean_client = (client_id or "default").strip() or "default"
        norm_settings = normalize_settings(settings)
        cls_id = int(norm_settings["selectedClsId"])
        settings_json = json.dumps(norm_settings, ensure_ascii=False)

        with self._lock:
            self._conn.execute(
                """
                INSERT INTO subscriptions (
                    endpoint, p256dh, auth, client_id, cls_id,
                    settings_json, created_at, updated_at, last_error
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
                ON CONFLICT(endpoint) DO UPDATE SET
                    p256dh = excluded.p256dh,
                    auth = excluded.auth,
                    client_id = excluded.client_id,
                    cls_id = excluded.cls_id,
                    settings_json = excluded.settings_json,
                    updated_at = excluded.updated_at,
                    last_error = NULL
                """,
                (endpoint, p256dh, auth, clean_client, cls_id, settings_json, now, now),
            )
            self._conn.commit()

        if settings is not None:
            self.sync_settings(clean_client, norm_settings)
        else:
            self.get_or_create_app_state(clean_client)

        return self.count_subscriptions(clean_client)

    def delete_subscription(self, endpoint: str) -> bool:
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM subscriptions WHERE endpoint = ?",
                (endpoint,),
            )
            self._conn.commit()
            return cur.rowcount > 0

    def delete_client_data(
        self,
        client_id: Optional[str] = None,
        endpoint: Optional[str] = None,
    ) -> dict[str, int]:
        """Permanently erases stored push subscriptions, sync state, and logs for a client."""
        clean_client = (
            client_id.strip() if isinstance(client_id, str) and client_id.strip() else None
        )
        clean_endpoint = (
            endpoint.strip() if isinstance(endpoint, str) and endpoint.strip() else None
        )
        if not clean_client and not clean_endpoint:
            return {"deletedSubscriptions": 0, "deletedState": 0}

        with self._lock:
            deleted_subs = 0
            if clean_client and clean_endpoint:
                cur = self._conn.execute(
                    "DELETE FROM subscriptions WHERE client_id = ? OR endpoint = ?",
                    (clean_client, clean_endpoint),
                )
                deleted_subs = max(0, int(cur.rowcount or 0))
            elif clean_client:
                cur = self._conn.execute(
                    "DELETE FROM subscriptions WHERE client_id = ?",
                    (clean_client,),
                )
                deleted_subs = max(0, int(cur.rowcount or 0))
            elif clean_endpoint:
                cur = self._conn.execute(
                    "DELETE FROM subscriptions WHERE endpoint = ?",
                    (clean_endpoint,),
                )
                deleted_subs = max(0, int(cur.rowcount or 0))

            deleted_state = 0
            if clean_client:
                cur_state = self._conn.execute(
                    "DELETE FROM app_state WHERE client_id = ?",
                    (clean_client,),
                )
                deleted_state = max(0, int(cur_state.rowcount or 0))
                self._conn.execute(
                    "DELETE FROM notification_log WHERE client_id = ?",
                    (clean_client,),
                )

            self._conn.commit()
            return {
                "deletedSubscriptions": deleted_subs,
                "deletedState": deleted_state,
            }

    def record_subscription_error(self, endpoint: str, error_msg: Optional[str]) -> None:
        with self._lock:
            self._conn.execute(
                "UPDATE subscriptions SET last_error = ?, updated_at = ? WHERE endpoint = ?",
                (error_msg, utc_now_iso(), endpoint),
            )
            self._conn.commit()

    def list_subscriptions(self, client_id: Optional[str] = None) -> list[dict[str, Any]]:
        with self._lock:
            if client_id:
                rows = self._conn.execute(
                    "SELECT * FROM subscriptions WHERE client_id = ? ORDER BY updated_at DESC",
                    (client_id,),
                ).fetchall()
            else:
                rows = self._conn.execute(
                    "SELECT * FROM subscriptions ORDER BY updated_at DESC"
                ).fetchall()

        out: list[dict[str, Any]] = []
        for row in rows:
            out.append(
                {
                    "endpoint": row["endpoint"],
                    "keys": {
                        "p256dh": row["p256dh"],
                        "auth": row["auth"],
                    },
                    "client_id": row["client_id"],
                    "cls_id": row["cls_id"],
                    "settings": normalize_settings(self._parse_json(row["settings_json"], {})),
                    "created_at": row["created_at"],
                    "updated_at": row["updated_at"],
                    "last_error": row["last_error"],
                }
            )
        return out

    def count_subscriptions(self, client_id: Optional[str] = None) -> int:
        with self._lock:
            if client_id:
                row = self._conn.execute(
                    "SELECT COUNT(*) AS cnt FROM subscriptions WHERE client_id = ?",
                    (client_id,),
                ).fetchone()
            else:
                row = self._conn.execute(
                    "SELECT COUNT(*) AS cnt FROM subscriptions"
                ).fetchone()
            return int(row["cnt"]) if row else 0

    # ---------------- App State ----------------

    def _row_to_app_state(self, row: sqlite3.Row) -> dict[str, Any]:
        settings = normalize_settings(self._parse_json(row["settings_json"], {}))
        seen = self._parse_json(row["seen_change_ids_json"], [])
        exams = self._parse_json(row["notified_exam_ids_json"], [])
        cached_bundle = (
            self._parse_json(row["cached_bundle_json"], None)
            if row["cached_bundle_json"]
            else None
        )
        return {
            "client_id": row["client_id"],
            "cls_id": int(row["cls_id"]),
            "settings": settings,
            "seen_change_ids": [str(x) for x in seen] if isinstance(seen, list) else [],
            "notified_exam_ids": [str(x) for x in exams] if isinstance(exams, list) else [],
            "has_seeded": bool(row["has_seeded"]),
            "last_evening_sync_date": row["last_evening_sync_date"],
            "last_sync_at": row["last_sync_at"],
            "last_status": row["last_status"],
            "last_error": row["last_error"],
            "last_updated": row["last_updated"],
            "cached_bundle": cached_bundle if isinstance(cached_bundle, dict) else None,
        }

    def get_app_state(self, client_id: str) -> Optional[dict[str, Any]]:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM app_state WHERE client_id = ?",
                (client_id,),
            ).fetchone()
            return self._row_to_app_state(row) if row else None

    def get_or_create_app_state(self, client_id: str = "default") -> dict[str, Any]:
        clean_client = (client_id or "default").strip() or "default"
        with self._lock:
            existing = self.get_app_state(clean_client)
            if existing is not None:
                return existing
            norm = normalize_settings(None)
            self._conn.execute(
                """
                INSERT INTO app_state (
                    client_id, cls_id, settings_json,
                    seen_change_ids_json, notified_exam_ids_json, has_seeded
                ) VALUES (?, ?, ?, '[]', '[]', 0)
                """,
                (
                    clean_client,
                    norm["selectedClsId"],
                    json.dumps(norm, ensure_ascii=False),
                ),
            )
            self._conn.commit()
            created = self.get_app_state(clean_client)
            assert created is not None
            return created

    def sync_settings(
        self,
        client_id: str,
        settings: dict[str, Any],
    ) -> dict[str, Any]:
        clean_client = (client_id or "default").strip() or "default"
        norm = normalize_settings(settings)
        cls_id = int(norm["selectedClsId"])
        settings_json = json.dumps(norm, ensure_ascii=False)

        with self._lock:
            existing = self.get_app_state(clean_client)
            if existing is None:
                self._conn.execute(
                    """
                    INSERT INTO app_state (
                        client_id, cls_id, settings_json,
                        seen_change_ids_json, notified_exam_ids_json, has_seeded
                    ) VALUES (?, ?, ?, '[]', '[]', 0)
                    """,
                    (clean_client, cls_id, settings_json),
                )
            else:
                class_changed = existing["cls_id"] != cls_id
                if class_changed:
                    self._conn.execute(
                        """
                        UPDATE app_state
                        SET cls_id = ?,
                            settings_json = ?,
                            seen_change_ids_json = '[]',
                            has_seeded = 0,
                            cached_bundle_json = NULL
                        WHERE client_id = ?
                        """,
                        (cls_id, settings_json, clean_client),
                    )
                else:
                    self._conn.execute(
                        """
                        UPDATE app_state
                        SET cls_id = ?, settings_json = ?
                        WHERE client_id = ?
                        """,
                        (cls_id, settings_json, clean_client),
                    )

            self._conn.execute(
                """
                UPDATE subscriptions
                SET cls_id = ?, settings_json = ?, updated_at = ?
                WHERE client_id = ?
                """,
                (cls_id, settings_json, utc_now_iso(), clean_client),
            )
            self._conn.commit()
            updated = self.get_app_state(clean_client)
            assert updated is not None
            return updated

    def update_sync_state(
        self,
        client_id: str,
        *,
        seen_change_ids: Optional[list[str]] = None,
        notified_exam_ids: Optional[list[str]] = None,
        has_seeded: Optional[bool] = None,
        last_evening_sync_date: Optional[str] = None,
        last_sync_at: Optional[str] = None,
        last_status: Optional[str] = None,
        last_error: Optional[str] = None,
        clear_error: bool = False,
        last_updated: Optional[str] = None,
        cached_bundle: Optional[dict[str, Any]] = None,
    ) -> dict[str, Any]:
        clean_client = (client_id or "default").strip() or "default"
        with self._lock:
            self.get_or_create_app_state(clean_client)
            updates: list[str] = []
            params: list[Any] = []

            if seen_change_ids is not None:
                updates.append("seen_change_ids_json = ?")
                params.append(json.dumps(seen_change_ids[-300:], ensure_ascii=False))
            if notified_exam_ids is not None:
                updates.append("notified_exam_ids_json = ?")
                params.append(json.dumps(notified_exam_ids[-300:], ensure_ascii=False))
            if has_seeded is not None:
                updates.append("has_seeded = ?")
                params.append(1 if has_seeded else 0)
            if last_evening_sync_date is not None:
                updates.append("last_evening_sync_date = ?")
                params.append(last_evening_sync_date)
            if last_sync_at is not None:
                updates.append("last_sync_at = ?")
                params.append(last_sync_at)
            if last_status is not None:
                updates.append("last_status = ?")
                params.append(last_status)
            if clear_error:
                updates.append("last_error = NULL")
            elif last_error is not None:
                updates.append("last_error = ?")
                params.append(last_error)
            if last_updated is not None:
                updates.append("last_updated = ?")
                params.append(last_updated)
            if cached_bundle is not None:
                updates.append("cached_bundle_json = ?")
                params.append(json.dumps(cached_bundle, ensure_ascii=False))

            if updates:
                params.append(clean_client)
                self._conn.execute(
                    f"UPDATE app_state SET {', '.join(updates)} WHERE client_id = ?",
                    params,
                )
                self._conn.commit()

            state = self.get_app_state(clean_client)
            assert state is not None
            return state

    def list_all_client_ids(self) -> list[str]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT client_id FROM app_state
                UNION
                SELECT DISTINCT client_id FROM subscriptions
                """
            ).fetchall()
            return [str(r["client_id"]) for r in rows]

    def get_primary_client_id(self) -> str:
        with self._lock:
            row = self._conn.execute(
                """
                SELECT client_id FROM app_state
                ORDER BY COALESCE(last_sync_at, '') DESC, rowid DESC
                LIMIT 1
                """
            ).fetchone()
            if row:
                return str(row["client_id"])
            sub = self._conn.execute(
                "SELECT client_id FROM subscriptions ORDER BY updated_at DESC LIMIT 1"
            ).fetchone()
            if sub:
                return str(sub["client_id"])
            return "default"

    # ---------------- Notification Log ----------------

    def log_notification(
        self,
        *,
        kind: str,
        title: str,
        body: str,
        delivery_method: str,
        success: bool,
        client_id: Optional[str] = None,
        error: Optional[str] = None,
    ) -> int:
        now = utc_now_iso()
        with self._lock:
            cur = self._conn.execute(
                """
                INSERT INTO notification_log (
                    sent_at, client_id, kind, title, body,
                    delivery_method, success, error
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    now,
                    client_id,
                    kind,
                    title,
                    body,
                    delivery_method,
                    1 if success else 0,
                    error,
                ),
            )
            # Keep table bounded to last 200 entries
            self._conn.execute(
                """
                DELETE FROM notification_log
                WHERE id NOT IN (
                    SELECT id FROM notification_log ORDER BY id DESC LIMIT 200
                )
                """
            )
            self._conn.commit()
            return int(cur.lastrowid or 0)

    def get_recent_notifications(
        self,
        limit: int = 20,
        client_id: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        safe_limit = max(1, min(int(limit), 100))
        with self._lock:
            if client_id:
                rows = self._conn.execute(
                    """
                    SELECT * FROM notification_log
                    WHERE client_id = ? OR client_id IS NULL
                    ORDER BY id DESC LIMIT ?
                    """,
                    (client_id, safe_limit),
                ).fetchall()
            else:
                rows = self._conn.execute(
                    "SELECT * FROM notification_log ORDER BY id DESC LIMIT ?",
                    (safe_limit,),
                ).fetchall()

        return [
            {
                "id": int(r["id"]),
                "sentAt": r["sent_at"],
                "clientId": r["client_id"],
                "kind": r["kind"],
                "title": r["title"],
                "body": r["body"],
                "deliveryMethod": r["delivery_method"],
                "success": bool(r["success"]),
                "error": r["error"],
            }
            for r in rows
        ]

    @staticmethod
    def _parse_json(raw: Optional[str], fallback: Any) -> Any:
        if not raw:
            return fallback
        try:
            return json.loads(raw)
        except Exception:
            return fallback
