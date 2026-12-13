"""Comprehensive tests for the TechniWhen Python Background Notifier service."""

from __future__ import annotations

import base64
import json
import threading
import urllib.request
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from pywebpush import WebPushException

from notifier.push_sender import PushSender, build_windows_toast_xml
from notifier.schedule_checker import (
    ScheduleChecker,
    filter_changes,
    filter_exams,
    format_change_notification,
    format_exam_notification,
    get_next_sync_info,
    parse_subject_meta,
    should_include_subject,
    should_run_background_sync,
)
from notifier.server import NotifierApp, create_server
from notifier.storage import NotifierStorage
from notifier.vapid_keys import (
    DEFAULT_VAPID_SUBJECT,
    generate_vapid_keys,
    load_or_create_vapid_keys,
    validate_public_key,
)


# ---------------------------------------------------------------------------
# 1. VAPID Key Generation, Persistence & Env Var Support
# ---------------------------------------------------------------------------


def test_vapid_key_format_and_persistence(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("VAPID_PUBLIC_KEY", raising=False)
    monkeypatch.delenv("VAPID_PRIVATE_KEY", raising=False)
    monkeypatch.delenv("VAPID_SUBJECT", raising=False)

    keys_file = tmp_path / "vapid_keys.json"
    pair1 = load_or_create_vapid_keys(keys_path=keys_file)

    assert keys_file.exists()
    assert len(pair1.public_key) == 87
    assert "=" not in pair1.public_key
    assert validate_public_key(pair1.public_key)
    raw_pub = base64.urlsafe_b64decode(pair1.public_key + "=")
    assert len(raw_pub) == 65
    assert raw_pub[0] == 0x04
    assert pair1.subject == DEFAULT_VAPID_SUBJECT

    # Reloading from disk returns the exact same keypair
    pair2 = load_or_create_vapid_keys(keys_path=keys_file)
    assert pair2.public_key == pair1.public_key
    assert pair2.private_key == pair1.private_key


def test_vapid_keys_from_env_vars(monkeypatch: pytest.MonkeyPatch) -> None:
    generated = generate_vapid_keys("mailto:test@example.com")

    # Raw 32-byte base64url private key
    monkeypatch.setenv("VAPID_PRIVATE_KEY", generated.private_key)
    monkeypatch.setenv("VAPID_PUBLIC_KEY", generated.public_key)
    monkeypatch.setenv("VAPID_SUBJECT", "mailto:custom@example.com")
    loaded_raw = load_or_create_vapid_keys()
    assert loaded_raw.public_key == generated.public_key
    assert loaded_raw.subject == "mailto:custom@example.com"

    # PEM private key
    monkeypatch.setenv("VAPID_PRIVATE_KEY", generated.private_key_pem)
    loaded_pem = load_or_create_vapid_keys()
    assert loaded_pem.public_key == generated.public_key

    # Mismatched public key fails loudly
    other = generate_vapid_keys()
    monkeypatch.setenv("VAPID_PUBLIC_KEY", other.public_key)
    with pytest.raises(ValueError, match="does not match"):
        load_or_create_vapid_keys()


# ---------------------------------------------------------------------------
# 2. SQLite Persistence CRUD
# ---------------------------------------------------------------------------


def test_storage_crud_and_class_change_resets_seed(tmp_path: Path) -> None:
    db = NotifierStorage(db_path=tmp_path / "test.db")
    try:
        count = db.upsert_subscription(
            client_id="client-a",
            endpoint="https://push.example.test/sub/1",
            p256dh="p256dh-val",
            auth="auth-val",
            settings={"selectedClsId": 24, "notifyChanges": True},
        )
        assert count == 1
        assert db.count_subscriptions("client-a") == 1

        subs = db.list_subscriptions("client-a")
        assert len(subs) == 1
        assert subs[0]["endpoint"] == "https://push.example.test/sub/1"
        assert subs[0]["cls_id"] == 24

        db.update_sync_state(
            "client-a",
            seen_change_ids=["chg-1", "chg-2"],
            has_seeded=True,
            last_status="ok",
        )
        state = db.get_app_state("client-a")
        assert state is not None
        assert state["has_seeded"] is True
        assert state["seen_change_ids"] == ["chg-1", "chg-2"]

        # Changing class resets has_seeded and seen_change_ids so switching class doesn't spam
        updated = db.sync_settings("client-a", {"selectedClsId": 18})
        assert updated["cls_id"] == 18
        assert updated["has_seeded"] is False
        assert updated["seen_change_ids"] == []

        # Notification log
        db.log_notification(
            kind="test",
            title="כותרת",
            body="תוכן",
            delivery_method="desktop_toast",
            success=True,
            client_id="client-a",
        )
        recent = db.get_recent_notifications(limit=5, client_id="client-a")
        assert len(recent) == 1
        assert recent[0]["title"] == "כותרת"
        assert recent[0]["success"] is True

        # Unsubscribe
        assert db.delete_subscription("https://push.example.test/sub/1") is True
        assert db.count_subscriptions("client-a") == 0
    finally:
        db.close()


# ---------------------------------------------------------------------------
# 3. Battery-Saving Sync Schedule Windows (06:00–17:15 + once at 22:00)
# ---------------------------------------------------------------------------


def test_battery_saving_sync_windows() -> None:
    # Quiet overnight before 06:00
    d_early = should_run_background_sync(datetime(2026, 3, 15, 5, 59))
    assert d_early.allowed is False
    assert d_early.reason == "quiet-hours"

    # Active daytime 06:00 through 17:15 inclusive
    for h, m in [(6, 0), (8, 30), (12, 0), (17, 0), (17, 15)]:
        d = should_run_background_sync(datetime(2026, 3, 15, h, m))
        assert d.allowed is True, f"Expected allowed at {h:02d}:{m:02d}"
        assert d.is_evening_slot is False
        assert d.reason == "daytime-window"

    # Quiet evening gap 17:16 through 21:59
    for h, m in [(17, 16), (19, 0), (21, 59)]:
        d = should_run_background_sync(datetime(2026, 3, 15, h, m))
        assert d.allowed is False, f"Expected quiet at {h:02d}:{m:02d}"
        assert d.reason == "quiet-hours"

    # Once at 22:00–22:59
    d_22 = should_run_background_sync(datetime(2026, 3, 15, 22, 0), last_evening_sync_date=None)
    assert d_22.allowed is True
    assert d_22.is_evening_slot is True
    assert d_22.reason == "evening-22-slot"

    # Already synced today at 22:00 -> blocked
    d_22_dup = should_run_background_sync(
        datetime(2026, 3, 15, 22, 30),
        last_evening_sync_date="2026-03-15",
    )
    assert d_22_dup.allowed is False
    assert d_22_dup.reason == "evening-already-synced"

    # Quiet after 23:00
    d_late = should_run_background_sync(datetime(2026, 3, 15, 23, 0))
    assert d_late.allowed is False
    assert d_late.reason == "quiet-hours"

    # Next sync labels
    assert get_next_sync_info(datetime(2026, 3, 15, 5, 10))["nextSyncLabel"] == "06:00"
    assert get_next_sync_info(datetime(2026, 3, 15, 10, 12))["nextSyncLabel"] == "10:30"
    assert get_next_sync_info(datetime(2026, 3, 15, 18, 0))["nextSyncLabel"] == "22:00"
    assert get_next_sync_info(datetime(2026, 3, 15, 22, 5))["nextSyncLabel"] == "מחר 06:00"


# ---------------------------------------------------------------------------
# 4. Subject / יח"ל / לשון עולים / פיזיקה 5 Filtering
# ---------------------------------------------------------------------------


def test_subject_filtering_matches_schedule_engine() -> None:
    # Spelling normalization פיסיקה -> פיזיקה
    p_meta = parse_subject_meta('פיסיקה-5 יח"ל')
    assert p_meta.base_subject == "פיזיקה"
    assert p_meta.unit_level == "5"
    assert p_meta.is_physics5 is True

    # פיזיקה - בגרות 1 יח"ל is NOT physics5
    p1_meta = parse_subject_meta('פיסיקה - בגרות 1 יח"ל')
    assert p1_meta.is_physics5 is False

    # לשון עולים detection
    assert parse_subject_meta('מבחן בלשון עולים י"ב').is_lashon_olim is True
    assert parse_subject_meta("עברית לעולים").is_lashon_olim is True

    filters = {
        "unitLevels": {"מתמטיקה": "5", "אנגלית": "4"},
        "includeLashonOlim": False,
        "includePhysics5": False,
        "hiddenSubjects": ["ספרות"],
    }

    assert should_include_subject('מתמטיקה-5 יח"ל', filters) is True
    assert should_include_subject('מתמטיקה-3 יח"ל', filters) is False
    assert should_include_subject('אנגלית 4 יח"ל', filters) is True
    assert should_include_subject('אנגלית 5 יח"ל', filters) is False
    assert should_include_subject("לשון עולים", filters) is False
    assert should_include_subject('פיסיקה-5 יח"ל', filters) is False
    assert should_include_subject('פיזיקה 5 יח"ל', filters) is False
    assert should_include_subject('פיסיקה - בגרות 1 יח"ל', filters) is True
    assert should_include_subject("ספרות", filters) is False
    assert should_include_subject("הסטוריה", filters) is True

    # Enabling toggles includes them
    filters_on = {
        "unitLevels": {"מתמטיקה": "all"},
        "includeLashonOlim": True,
        "includePhysics5": True,
        "hiddenSubjects": [],
    }
    assert should_include_subject('מתמטיקה-3 יח"ל', filters_on) is True
    assert should_include_subject("לשון עולים", filters_on) is True
    assert should_include_subject('פיסיקה-5 יח"ל', filters_on) is True

    changes = [
        {"id": "1", "type": "cancellation", "subject": 'מתמטיקה-3 יח"ל', "rawText": ""},
        {"id": "2", "type": "substitution", "subject": 'מתמטיקה-5 יח"ל', "rawText": ""},
        {"id": "3", "type": "cancellation", "subject": 'פיסיקה-5 יח"ל', "rawText": ""},
    ]
    kept_changes = filter_changes(changes, filters)
    assert [c["id"] for c in kept_changes] == ["2"]

    exams = [
        {"id": "e1", "title": "מבחן בלשון עולים", "subject": "לשון", "inferredSubject": "לשון עולים"},
        {"id": "e2", "title": "מבחן בפיזיקה", "subject": "פיזיקה", "inferredSubject": 'פיסיקה-5 יח"ל'},
        {"id": "e3", "title": "מבחן במתמטיקה", "subject": "מתמטיקה", "inferredSubject": 'מתמטיקה-5 יח"ל'},
    ]
    kept_exams = filter_exams(exams, filters)
    assert [e["id"] for e in kept_exams] == ["e3"]


# ---------------------------------------------------------------------------
# 5. Formatting, Diffing Without Spam, has_seeded Flag & Auto-Pruning 410
# ---------------------------------------------------------------------------


def test_notification_formatting_hebrew() -> None:
    cancel = format_change_notification(
        {
            "id": "c1",
            "type": "cancellation",
            "subject": "מתמטיקה-5 יח\"ל",
            "date": "15.03.2026",
            "hour": 3,
            "startTime": "09:55",
        }
    )
    assert cancel["title"] == "שיעור מבוטל במערכת"
    assert cancel["body"] == "15.03.2026 • שעה 3 (09:55)"
    assert "מתמטיקה" not in cancel["title"]
    assert "מתמטיקה" not in cancel["body"]

    sub = format_change_notification(
        {
            "id": "s1",
            "type": "substitution",
            "subject": "אנגלית",
            "date": "15.03.2026",
            "hour": 5,
            "startTime": "11:30",
            "substituteTeacher": "דנה כהן",
        }
    )
    assert sub["title"] == "החלפת מורה — אנגלית"
    assert sub["body"] == "15.03.2026 • שעה 5 (11:30) • מילוי מקום: דנה כהן"

    exam_today = format_exam_notification(
        {
            "id": "ex1",
            "inferredSubject": "פיזיקה",
            "dayOfWeek": "יום ראשון",
            "date": "15.03.2026",
            "startTime": "08:10",
            "endTime": "09:40",
            "room": "חדר 40",
        },
        days=0,
    )
    assert exam_today["title"] == "מבחן קרוב היום: פיזיקה"
    assert exam_today["body"] == "יום ראשון 15.03.2026 • 08:10–09:40 • חדר 40"

    exam_3d = format_exam_notification(
        {
            "id": "ex2",
            "subject": "מתמטיקה",
            "dayOfWeek": "יום רביעי",
            "date": "18.03.2026",
            "startTime": "09:55",
            "endTime": "11:25",
            "room": "",
        },
        days=3,
    )
    assert exam_3d["title"] == "מבחן קרוב בעוד 3 ימים: מתמטיקה"
    assert exam_3d["body"] == "יום רביעי 18.03.2026 • 09:55–11:25"


def test_diffing_uses_has_seeded_not_empty_len_and_avoids_duplicates(tmp_path: Path) -> None:
    db = NotifierStorage(db_path=tmp_path / "diff.db")
    keys = generate_vapid_keys()
    sent_toasts: list[tuple[str, str]] = []
    sent_pushes: list[dict[str, Any]] = []

    def fake_webpush(**kwargs: Any) -> Any:
        sent_pushes.append(json.loads(kwargs["data"]))
        return SimpleNamespace(status_code=201)

    def fake_toast(title: str, body: str) -> tuple[bool, None]:
        sent_toasts.append((title, body))
        return True, None

    sender = PushSender(
        db,
        keys,
        desktop_toast_enabled=True,
        webpush_fn=fake_webpush,
        toast_fn=fake_toast,
    )

    db.upsert_subscription(
        client_id="c1",
        endpoint="https://push.example/1",
        p256dh="pub1",
        auth="auth1",
        settings={"selectedClsId": 24, "notifyChanges": True, "notifyExamsWeek": True},
    )

    # First check returns EMPTY changes -> sets has_seeded=True without spamming
    current_bundle: dict[str, Any] = {
        "cls": 24,
        "lastUpdated": "15.03.2026 08:00",
        "changes": [],
        "exams": [
            {
                "id": "ex-soon",
                "isoDate": "2026-03-16",
                "date": "16.03.2026",
                "dayOfWeek": "יום שני",
                "subject": "מתמטיקה",
                "title": "מבחן במתמטיקה",
                "startTime": "08:10",
                "endTime": "09:40",
                "room": "חדר 12",
            },
            {
                "id": "ex-far",
                "isoDate": "2026-03-30",
                "date": "30.03.2026",
                "dayOfWeek": "יום שני",
                "subject": "אנגלית",
                "title": "מבחן באנגלית",
                "startTime": "08:10",
                "endTime": "09:40",
                "room": "חדר 14",
            },
        ],
    }

    fixed_now = datetime(2026, 3, 15, 9, 0)
    checker = ScheduleChecker(
        db,
        sender,
        fetch_fn=lambda _cls, _cache: current_bundle,
        now_fn=lambda: fixed_now,
    )

    r1 = checker.check_client("c1", force=True)
    assert r1["ok"] is True
    assert r1["newChangesCount"] == 0
    assert r1["newExamsCount"] == 1  # only ex-soon (1 day away), not ex-far (15 days away)
    assert len(sent_toasts) == 1
    assert "מבחן קרוב מחר: מתמטיקה" in sent_toasts[0][0]

    # Second check introduces first real change -> MUST notify because has_seeded is True!
    current_bundle["changes"] = [
        {
            "id": "chg-new-1",
            "type": "cancellation",
            "date": "15.03.2026",
            "hour": 4,
            "startTime": "10:40",
            "subject": "היסטוריה",
            "rawText": "ביטול שיעור",
        }
    ]
    r2 = checker.check_client("c1", force=True)
    assert r2["newChangesCount"] == 1
    assert r2["newExamsCount"] == 0  # exam already notified
    assert r2["webPushSent"] == 1
    assert r2["desktopToastSent"] == 1
    assert sent_toasts[-1] == ("שיעור מבוטל במערכת", "15.03.2026 • שעה 4 (10:40)")

    # Third check with exact same bundle -> ZERO duplicate notifications
    r3 = checker.check_client("c1", force=True)
    assert r3["newChangesCount"] == 0
    assert r3["newExamsCount"] == 0
    assert r3["webPushSent"] == 0
    assert r3["desktopToastSent"] == 0
    assert len(sent_toasts) == 2

    db.close()


def test_expired_410_subscription_auto_pruned(tmp_path: Path) -> None:
    db = NotifierStorage(db_path=tmp_path / "prune.db")
    keys = generate_vapid_keys()
    db.upsert_subscription(
        client_id="c1",
        endpoint="https://push.example/expired",
        p256dh="pub",
        auth="auth",
    )

    def fail_410(**_kwargs: Any) -> Any:
        resp = SimpleNamespace(status_code=410, reason="Gone", text="Expired")
        raise WebPushException("Gone", response=resp)

    sender = PushSender(
        db,
        keys,
        desktop_toast_enabled=False,
        webpush_fn=fail_410,
    )
    res = sender.send_notification(title="t", body="b", client_id="c1")
    assert res["webPushSent"] == 0
    assert res["webPushFailed"] == 1
    assert res["prunedSubscriptions"] == 1
    assert db.count_subscriptions("c1") == 0
    db.close()


def test_windows_toast_xml_escapes_special_chars() -> None:
    xml = build_windows_toast_xml("מבחן <מתמטיקה> & 'אנגלית'", 'שעה 3 "בוקר"')
    assert "&lt;מתמטיקה&gt;" in xml
    assert "&amp;" in xml
    assert "שעה 3" in xml


# ---------------------------------------------------------------------------
# 6. Live HTTP Endpoints End-to-End Test
# ---------------------------------------------------------------------------


def _http_json(
    base_url: str,
    path: str,
    method: str = "GET",
    body: dict[str, Any] | None = None,
) -> tuple[int, dict[str, str], dict[str, Any]]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(f"{base_url}{path}", data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=5) as resp:
        raw = resp.read().decode("utf-8")
        return resp.status, dict(resp.headers), json.loads(raw) if raw else {}


def test_live_http_endpoints(tmp_path: Path) -> None:
    db = NotifierStorage(db_path=tmp_path / "http.db")
    keys = load_or_create_vapid_keys(keys_path=tmp_path / "vapid.json")

    push_calls: list[dict[str, Any]] = []
    toast_calls: list[tuple[str, str]] = []

    def fake_webpush(**kwargs: Any) -> Any:
        push_calls.append(json.loads(kwargs["data"]))
        return SimpleNamespace(status_code=201)

    def fake_toast(title: str, body: str) -> tuple[bool, None]:
        toast_calls.append((title, body))
        return True, None

    sender = PushSender(
        db,
        keys,
        desktop_toast_enabled=True,
        webpush_fn=fake_webpush,
        toast_fn=fake_toast,
    )

    bundle_state: dict[str, Any] = {
        "cls": 24,
        "lastUpdated": "15.03.2026 09:00",
        "changes": [
            {
                "id": "seed-chg-1",
                "type": "cancellation",
                "date": "15.03.2026",
                "hour": 1,
                "startTime": "08:10",
                "subject": "תנ\"ך",
                "rawText": "ביטול",
            }
        ],
        "exams": [],
    }
    checker = ScheduleChecker(
        db,
        sender,
        fetch_fn=lambda _cls, _cache: bundle_state,
        now_fn=lambda: datetime(2026, 3, 15, 9, 15),
    )
    app = NotifierApp(
        storage=db,
        vapid_keys=keys,
        push_sender=sender,
        checker=checker,
        poll_interval_seconds=60.0,
    )
    httpd = create_server(host="127.0.0.1", port=0, app=app, start_scheduler=True)
    port = httpd.server_address[1]
    base_url = f"http://127.0.0.1:{port}"
    server_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    server_thread.start()

    try:
        # 1. GET /api/push/health
        status, headers, data = _http_json(base_url, "/api/push/health")
        assert status == 200
        assert headers.get("Access-Control-Allow-Origin") == "*"
        assert data == {"ok": True, "service": "techniwhen-python-notifier"}

        # 2. GET /api/push/vapid-public-key
        status, _, data = _http_json(base_url, "/api/push/vapid-public-key")
        assert status == 200
        assert validate_public_key(data["publicKey"])

        # 3. POST /api/push/sync-settings
        status, _, data = _http_json(
            base_url,
            "/api/push/sync-settings",
            method="POST",
            body={
                "clientId": "web-client-1",
                "settings": {
                    "selectedClsId": 24,
                    "notifyChanges": True,
                    "notifyExamsWeek": True,
                    "backgroundSyncEnabled": True,
                    "subjectFilters": {
                        "unitLevels": {"מתמטיקה": "5"},
                        "includeLashonOlim": False,
                        "includePhysics5": True,
                        "hiddenSubjects": [],
                    },
                },
            },
        )
        assert status == 200
        assert data["ok"] is True
        assert data["syncedClsId"] == 24

        # 4. POST /api/push/subscribe
        status, _, data = _http_json(
            base_url,
            "/api/push/subscribe",
            method="POST",
            body={
                "clientId": "web-client-1",
                "subscription": {
                    "endpoint": "https://fcm.googleapis.com/fcm/send/demo-token",
                    "keys": {"p256dh": "demo-p256dh", "auth": "demo-auth"},
                },
                "settings": {"selectedClsId": 24, "notifyChanges": True},
            },
        )
        assert status == 200
        assert data == {"ok": True, "subscriptionCount": 1}

        # 5. GET /api/push/status?clientId=web-client-1
        status, _, data = _http_json(base_url, "/api/push/status?clientId=web-client-1")
        assert status == 200
        assert data["ok"] is True
        assert data["running"] is True
        assert data["desktopToastEnabled"] is True
        assert data["subscriptionCount"] == 1
        assert data["syncedClsId"] == 24
        assert data["nextSyncLabel"] == "09:30"

        # 6. POST /api/push/check-now (initial seed -> 0 new changes)
        status, _, data = _http_json(
            base_url,
            "/api/push/check-now",
            method="POST",
            body={"clientId": "web-client-1", "force": True},
        )
        assert status == 200
        assert data["ok"] is True
        assert data["newChangesCount"] == 0
        assert data["lastUpdated"] == "15.03.2026 09:00"

        # Add a new substitution and call /api/push/check-now again
        bundle_state["changes"].append(
            {
                "id": "new-sub-2",
                "type": "substitution",
                "date": "15.03.2026",
                "hour": 2,
                "startTime": "08:55",
                "subject": "פיזיקה",
                "substituteTeacher": "משה לוי",
                "rawText": "מילוי מקום",
            }
        )
        status, _, data = _http_json(
            base_url,
            "/api/push/check-now",
            method="POST",
            body={"clientId": "web-client-1", "force": True},
        )
        assert status == 200
        assert data["ok"] is True
        assert data["newChangesCount"] == 1
        assert data["webPushSent"] == 1
        assert data["desktopToastSent"] == 1

        # 7. POST /api/push/test -> sends via BOTH Web Push and Desktop Toast
        status, _, data = _http_json(
            base_url,
            "/api/push/test",
            method="POST",
            body={"clientId": "web-client-1"},
        )
        assert status == 200
        assert data["ok"] is True
        assert data["webPushSent"] == 1
        assert data["webPushFailed"] == 0
        assert data["desktopToastSent"] is True
        assert "Web Push" in data["message"]
        assert len(push_calls) == 2
        assert len(toast_calls) == 2

        # 8. POST /api/push/unsubscribe
        status, _, data = _http_json(
            base_url,
            "/api/push/unsubscribe",
            method="POST",
            body={"endpoint": "https://fcm.googleapis.com/fcm/send/demo-token"},
        )
        assert status == 200
        assert data == {"ok": True}

        status, _, data = _http_json(base_url, "/api/push/status?clientId=web-client-1")
        assert data["subscriptionCount"] == 0
        assert len(data["recentNotifications"]) >= 4
    finally:
        httpd.shutdown()
        httpd.server_close()
        app.stop()


# ---------------------------------------------------------------------------
# 7. Right-to-Deletion (Israeli Privacy Protection Law) Unit & HTTP Tests
# ---------------------------------------------------------------------------


def test_delete_client_data_storage(tmp_path: Path) -> None:
    db = NotifierStorage(db_path=tmp_path / "delete_unit.db")
    try:
        db.upsert_subscription(
            client_id="client-del",
            endpoint="https://push.example.test/del-1",
            p256dh="pub1",
            auth="auth1",
            settings={"selectedClsId": 24, "notifyChanges": True},
        )
        db.upsert_subscription(
            client_id="client-del",
            endpoint="https://push.example.test/del-2",
            p256dh="pub2",
            auth="auth2",
            settings={"selectedClsId": 24, "notifyChanges": True},
        )
        db.upsert_subscription(
            client_id="client-keep",
            endpoint="https://push.example.test/keep-1",
            p256dh="pub3",
            auth="auth3",
            settings={"selectedClsId": 18, "notifyChanges": True},
        )
        db.log_notification(
            kind="change",
            title="עדכון",
            body="גוף",
            delivery_method="web_push",
            success=True,
            client_id="client-del",
        )
        db.log_notification(
            kind="change",
            title="עדכון אחר",
            body="גוף אחר",
            delivery_method="web_push",
            success=True,
            client_id="client-keep",
        )

        # Empty call is a safe no-op
        assert db.delete_client_data() == {"deletedSubscriptions": 0, "deletedState": 0}
        assert db.count_subscriptions("client-del") == 2

        # Delete by endpoint only removes that single subscription, preserves state
        res_ep = db.delete_client_data(endpoint="https://push.example.test/del-1")
        assert res_ep == {"deletedSubscriptions": 1, "deletedState": 0}
        assert db.count_subscriptions("client-del") == 1
        assert db.get_app_state("client-del") is not None

        # Delete by client_id removes remaining subscription, app_state, and client logs
        res_client = db.delete_client_data(client_id="client-del")
        assert res_client == {"deletedSubscriptions": 1, "deletedState": 1}
        assert db.count_subscriptions("client-del") == 0
        assert db.get_app_state("client-del") is None
        assert [n for n in db.get_recent_notifications(limit=20) if n["clientId"] == "client-del"] == []

        # Other client remains completely intact
        assert db.count_subscriptions("client-keep") == 1
        assert db.get_app_state("client-keep") is not None
        assert len([n for n in db.get_recent_notifications(limit=20) if n["clientId"] == "client-keep"]) == 1
    finally:
        db.close()


def test_http_delete_data_endpoint(tmp_path: Path) -> None:
    db = NotifierStorage(db_path=tmp_path / "delete_http.db")
    keys = load_or_create_vapid_keys(keys_path=tmp_path / "vapid_del.json")
    sender = PushSender(db, keys, desktop_toast_enabled=False)
    checker = ScheduleChecker(
        db,
        sender,
        fetch_fn=lambda _cls, _cache: {"cls": 24, "lastUpdated": "now", "changes": [], "exams": []},
        now_fn=lambda: datetime(2026, 12, 2, 10, 0),
    )
    app = NotifierApp(
        storage=db,
        vapid_keys=keys,
        push_sender=sender,
        checker=checker,
        poll_interval_seconds=60.0,
    )
    httpd = create_server(host="127.0.0.1", port=0, app=app, start_scheduler=False)
    port = httpd.server_address[1]
    base_url = f"http://127.0.0.1:{port}"
    server_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    server_thread.start()

    try:
        # Seed two clients via HTTP
        for cid, ep in [
            ("erase-me", "https://fcm.googleapis.com/fcm/send/erase-1"),
            ("erase-me", "https://fcm.googleapis.com/fcm/send/erase-2"),
            ("stay-here", "https://fcm.googleapis.com/fcm/send/stay-1"),
        ]:
            status, _, data = _http_json(
                base_url,
                "/api/push/subscribe",
                method="POST",
                body={
                    "clientId": cid,
                    "subscription": {
                        "endpoint": ep,
                        "keys": {"p256dh": "k-p256dh", "auth": "k-auth"},
                    },
                    "settings": {"selectedClsId": 24, "notifyChanges": True},
                },
            )
            assert status == 200
            assert data["ok"] is True

        # Verify SQLite has both clients before deletion
        assert db.count_subscriptions("erase-me") == 2
        assert db.get_app_state("erase-me") is not None
        assert db.count_subscriptions("stay-here") == 1

        # Call POST /api/push/delete-data for erase-me (with both clientId and endpoint)
        status, headers, data = _http_json(
            base_url,
            "/api/push/delete-data",
            method="POST",
            body={
                "clientId": "erase-me",
                "endpoint": "https://fcm.googleapis.com/fcm/send/erase-1",
            },
        )
        assert status == 200
        assert headers.get("Access-Control-Allow-Origin") == "*"
        assert data == {
            "ok": True,
            "deletedSubscriptions": 2,
            "deletedState": 1,
        }

        # Verify SQLite rows for erase-me are completely gone
        assert db.list_subscriptions("erase-me") == []
        assert db.get_app_state("erase-me") is None

        # Read-only GET /api/push/status must NOT recreate deleted app_state
        status, _, data = _http_json(base_url, "/api/push/status?clientId=erase-me")
        assert status == 200
        assert data["ok"] is True
        assert data["subscriptionCount"] == 0
        assert data["syncedClsId"] is None
        assert data["lastSyncAt"] is None
        assert data["lastStatus"] is None
        assert data["lastError"] is None
        assert db.get_app_state("erase-me") is None

        # Verify stay-here is unaffected
        assert db.count_subscriptions("stay-here") == 1
        assert db.get_app_state("stay-here") is not None

        # Second call for erase-me is idempotent (0 deleted)
        status, _, data = _http_json(
            base_url,
            "/api/push/delete-data",
            method="POST",
            body={"clientId": "erase-me"},
        )
        assert status == 200
        assert data == {"ok": True, "deletedSubscriptions": 0, "deletedState": 0}

        # Endpoint-only deletion removes stay-here's subscription without deleting its app_state
        status, _, data = _http_json(
            base_url,
            "/api/push/delete-data",
            method="POST",
            body={"endpoint": "https://fcm.googleapis.com/fcm/send/stay-1"},
        )
        assert status == 200
        assert data == {"ok": True, "deletedSubscriptions": 1, "deletedState": 0}
        assert db.count_subscriptions("stay-here") == 0
        assert db.get_app_state("stay-here") is not None
    finally:
        httpd.shutdown()
        httpd.server_close()
        app.stop()


def test_custom_exam_reminder_days(tmp_path: Path) -> None:
    db = NotifierStorage(db_path=tmp_path / "exam_days.db")
    keys = generate_vapid_keys()
    toasts: list[tuple[str, str]] = []

    sender = PushSender(
        db,
        keys,
        desktop_toast_enabled=True,
        toast_fn=lambda t, b: (toasts.append((t, b)) or (True, None)),
    )

    db.upsert_subscription(
        client_id="c-rem",
        endpoint="https://push.example/rem",
        p256dh="pub",
        auth="auth",
        settings={
            "selectedClsId": 24,
            "notifyChanges": False,
            "notifyExamsWeek": True,
            "examReminderDays": [3, 1],
        },
    )

    bundle: dict[str, Any] = {
        "cls": 24,
        "lastUpdated": "15.03.2026 08:00",
        "changes": [],
        "exams": [
            {
                "id": "ex-5d",
                "isoDate": "2026-03-20",
                "date": "20.03.2026",
                "dayOfWeek": "יום שישי",
                "subject": "פיזיקה",
                "title": "מבחן בפיזיקה",
                "startTime": "08:10",
                "endTime": "09:40",
                "room": "12",
            },
            {
                "id": "ex-3d",
                "isoDate": "2026-03-18",
                "date": "18.03.2026",
                "dayOfWeek": "יום רביעי",
                "subject": "מתמטיקה",
                "title": "מבחן במתמטיקה",
                "startTime": "08:10",
                "endTime": "09:40",
                "room": "14",
            },
        ],
    }

    now_holder = {"now": datetime(2026, 3, 15, 9, 0)}
    checker = ScheduleChecker(
        db,
        sender,
        fetch_fn=lambda _cls, _cache: bundle,
        now_fn=lambda: now_holder["now"],
    )

    # On Mar 15: ex-5d is 5 days away (> max threshold 3 -> skipped); ex-3d is 3 days away -> fires bucket 3
    r1 = checker.check_client("c-rem", force=True)
    assert r1["newExamsCount"] == 1
    assert len(toasts) == 1
    assert "מתמטיקה" in toasts[0][0]

    # On Mar 17: ex-3d is now 1 day away -> fires bucket 1; ex-5d is 3 days away -> fires bucket 3
    now_holder["now"] = datetime(2026, 3, 17, 9, 0)
    r2 = checker.check_client("c-rem", force=True)
    assert r2["newExamsCount"] == 2
    assert len(toasts) == 3

    # Re-checking same day does not duplicate either bucket
    r3 = checker.check_client("c-rem", force=True)
    assert r3["newExamsCount"] == 0
    assert len(toasts) == 3
    db.close()
