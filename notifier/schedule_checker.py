"""Battery-saving schedule checker, subject filter engine, and background scheduler."""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any, Callable, Optional

from .push_sender import PushSender
from .storage import NotifierStorage, normalize_settings, utc_now_iso

logger = logging.getLogger("techniwhen.notifier")

DEFAULT_SCHEDULE_API_BASE = "http://127.0.0.1:8787"
UPSTREAM_SHAHAF_BASE = "https://techni.shahaf.site"

# Regexes mirrored identically from web/src/shared/scheduleEngine.ts
LASHON_OLIM_RE = re.compile(
    r'לשון[\s\S]*עולים|עולים[\s\S]*לשון|עברית\s*לעולים|'
    r'(?:^|[\s"״\'׳\-–—(])עולים(?:$|[\s"״\'׳\-–—),.!])',
    re.IGNORECASE,
)
PHYSICS_RE = re.compile(r"פי[זס]יקה", re.IGNORECASE)
PHYSICS_1_BAGRUT_RE = re.compile(r"פי[זס]יקה\s*[-–—]?\s*בגרות\s*1\s*יח", re.IGNORECASE)
UNIT_LEVEL_RE = re.compile(
    r'(?:^|[\s\-–—(])([1-5])\s*(?:יח["״׳\']?ל|יחל|יח[\'׳]|יחידות)(?:$|[\s\-–—),.!])'
)
UNIT_LEVEL_STRIP_RE = re.compile(
    r'[\s\-–—(]*[1-5]\s*(?:יח["״׳\']?ל|יחל|יח[\'׳]|יחידות)[\s\-–—)]*'
)
PHYSICS_5_BARE_RE = re.compile(r"פי[זס]יקה[\s\-–—]*5\b", re.IGNORECASE)
TANACH_RE = re.compile(r"(^|[\s\-])תנך($|[\s\-])")


def normalize_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").replace("\u00a0", " ")).strip()


def normalize_subject_spelling(text: str) -> str:
    """Canonicalizes Hebrew spelling variations (פיסיקה -> פיזיקה, הסטוריה -> היסטוריה, תנך -> תנ"ך)."""
    s = normalize_whitespace(text)
    s = s.replace("פיסיקה", "פיזיקה")
    s = s.replace("הסטוריה", "היסטוריה")
    s = TANACH_RE.sub(r'\1תנ"ך\2', s)
    return s


@dataclass(frozen=True)
class ParsedSubjectMeta:
    raw: str
    base_subject: str
    unit_level: Optional[str]
    is_lashon_olim: bool
    is_physics5: bool
    normalized_key: str


def parse_subject_meta(raw_subject: str) -> ParsedSubjectMeta:
    """Parses base subject, יח"ל level, לשון עולים, and פיזיקה 5 יח"ל identically to scheduleEngine.ts."""
    cleaned = normalize_whitespace(raw_subject)
    is_lashon_olim = bool(LASHON_OLIM_RE.search(cleaned))
    is_physics_1_bagrut = bool(PHYSICS_1_BAGRUT_RE.search(cleaned))

    unit_match = UNIT_LEVEL_RE.search(cleaned)
    unit_level: Optional[str] = (
        None if is_physics_1_bagrut else (unit_match.group(1) if unit_match else None)
    )

    base = cleaned
    if is_physics_1_bagrut:
        base = 'פיזיקה - בגרות 1 יח"ל'
    elif unit_match:
        base = UNIT_LEVEL_STRIP_RE.sub(" ", cleaned)
        base = re.sub(r"[\-–—]+$", "", base).strip()

    base = re.sub(r"[\-–—]+$", "", normalize_subject_spelling(base)).strip()

    is_physics5 = (
        not is_physics_1_bagrut
        and bool(PHYSICS_RE.search(cleaned))
        and (unit_level == "5" or bool(PHYSICS_5_BARE_RE.search(cleaned)))
    )

    if is_lashon_olim:
        base = "לשון עולים"
    elif is_physics5 and not base:
        base = "פיזיקה"

    final_base = base or cleaned
    return ParsedSubjectMeta(
        raw=cleaned,
        base_subject=final_base,
        unit_level=unit_level if unit_level is not None else ("5" if is_physics5 else None),
        is_lashon_olim=is_lashon_olim,
        is_physics5=is_physics5,
        normalized_key=final_base.lower(),
    )


def should_include_subject(
    subject_text: str,
    filters: Optional[dict[str, Any]],
    extra_text: str = "",
) -> bool:
    """Determines whether a subject/change/exam matches the user's SubjectFilterConfig."""
    if not isinstance(filters, dict):
        return True

    combined_text = f"{subject_text} {extra_text}".strip() if extra_text else subject_text
    meta = parse_subject_meta(subject_text or "")
    extra_meta = parse_subject_meta(extra_text) if extra_text else None
    combined_meta = parse_subject_meta(combined_text) if extra_text else meta

    include_lashon_olim = bool(filters.get("includeLashonOlim", False))
    include_physics5 = bool(filters.get("includePhysics5", True))
    unit_levels_raw = filters.get("unitLevels") or {}
    hidden_subjects_raw = filters.get("hiddenSubjects") or []

    # 1. Explicit toggle: לשון עולים
    if (
        meta.is_lashon_olim
        or (extra_meta and extra_meta.is_lashon_olim)
        or combined_meta.is_lashon_olim
    ) and not include_lashon_olim:
        return False

    # 2. Explicit toggle: פיזיקה 5 יח"ל (matches both פיסיקה and פיזיקה)
    if (
        meta.is_physics5
        or (extra_meta and extra_meta.is_physics5)
        or combined_meta.is_physics5
    ) and not include_physics5:
        return False

    # 3. Per-subject יח"ל selection (normalize filter keys for spelling consistency)
    if isinstance(unit_levels_raw, dict) and unit_levels_raw:
        unit_levels: dict[str, str] = {}
        for k, v in unit_levels_raw.items():
            if isinstance(k, str) and v is not None:
                norm_k = parse_subject_meta(k).base_subject
                unit_levels[k] = str(v)
                unit_levels[norm_k] = str(v)

        base_for_lookup = (
            extra_meta.base_subject
            if (extra_meta and extra_meta.unit_level)
            else (meta.base_subject or combined_meta.base_subject)
        )
        selected_unit = (
            unit_levels.get(meta.base_subject)
            or (unit_levels.get(extra_meta.base_subject) if extra_meta else None)
            or unit_levels.get(base_for_lookup)
        )
        if selected_unit and selected_unit != "all":
            detected_unit = (
                meta.unit_level
                or (extra_meta.unit_level if extra_meta else None)
                or combined_meta.unit_level
            )
            if detected_unit is not None and str(detected_unit) != str(selected_unit):
                return False

    # 4. Hidden optional subjects / electives
    if isinstance(hidden_subjects_raw, list) and hidden_subjects_raw:
        hidden_bases = {parse_subject_meta(str(s)).base_subject for s in hidden_subjects_raw if s}
        hidden_raw_set = {str(s) for s in hidden_subjects_raw if s}
        if (
            meta.base_subject in hidden_bases
            or (extra_meta and extra_meta.base_subject in hidden_bases)
            or meta.raw in hidden_raw_set
        ):
            return False

    return True


def filter_changes(
    changes: list[dict[str, Any]],
    filters: Optional[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Filters schedule changes (cancellations & substitutions) using subjectFilters."""
    result: list[dict[str, Any]] = []
    for item in changes or []:
        if not isinstance(item, dict):
            continue
        if item.get("type") not in ("cancellation", "substitution"):
            continue
        text = str(item.get("subject") or item.get("rawText") or "")
        raw_text = str(item.get("rawText") or "")
        if should_include_subject(text, filters, raw_text):
            result.append(item)
    return result


def filter_exams(
    exams: list[dict[str, Any]],
    filters: Optional[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Filters exams using subjectFilters (preferring inferredSubject when available)."""
    result: list[dict[str, Any]] = []
    for exam in exams or []:
        if not isinstance(exam, dict):
            continue
        inferred = str(exam.get("inferredSubject") or "").strip()
        title = str(exam.get("title") or "").strip()
        subject = str(exam.get("subject") or "").strip()
        primary = inferred or title or subject
        extra = f"{title} {subject}".strip() if inferred else subject
        if should_include_subject(primary, filters, extra):
            result.append(exam)
    return result


def get_days_until_iso_date(
    iso_date: str,
    now: Optional[datetime] = None,
) -> int:
    """Returns signed days from local today to YYYY-MM-DD (0 = today, 1 = tomorrow)."""
    if not iso_date or not isinstance(iso_date, str):
        return 999
    parts = iso_date.strip().split("-")
    if len(parts) != 3:
        return 999
    try:
        target = date(int(parts[0]), int(parts[1]), int(parts[2]))
    except ValueError:
        return 999
    ref = (now or datetime.now()).date()
    return (target - ref).days


@dataclass(frozen=True)
class BackgroundWindowDecision:
    allowed: bool
    is_evening_slot: bool
    date_key: str
    reason: str


def should_run_background_sync(
    now: Optional[datetime] = None,
    last_evening_sync_date: Optional[str] = None,
) -> BackgroundWindowDecision:
    """
    Battery-saving policy matching web/src/shared/scheduleEngine.ts:
    - 06:00 through 17:15 inclusive (every 30 min + 15-min grace)
    - PLUS once per evening during 22:00–22:59 (tracked by last_evening_sync_date)
    - Silent 17:16–21:59 and 23:00–05:59
    """
    current = now or datetime.now()
    date_key = current.strftime("%Y-%m-%d")
    total_minutes = current.hour * 60 + current.minute

    if 6 * 60 <= total_minutes <= 17 * 60 + 15:
        return BackgroundWindowDecision(
            allowed=True,
            is_evening_slot=False,
            date_key=date_key,
            reason="daytime-window",
        )

    if 22 * 60 <= total_minutes < 23 * 60:
        if last_evening_sync_date == date_key:
            return BackgroundWindowDecision(
                allowed=False,
                is_evening_slot=True,
                date_key=date_key,
                reason="evening-already-synced",
            )
        return BackgroundWindowDecision(
            allowed=True,
            is_evening_slot=True,
            date_key=date_key,
            reason="evening-22-slot",
        )

    return BackgroundWindowDecision(
        allowed=False,
        is_evening_slot=False,
        date_key=date_key,
        reason="quiet-hours",
    )


def get_next_sync_info(now: Optional[datetime] = None) -> dict[str, Any]:
    """Computes next scheduled sync slot and Hebrew label (matching getNextSyncInfo)."""
    current = now or datetime.now()
    total_minutes = current.hour * 60 + current.minute
    is_day_window = total_minutes >= 6 * 60 and (
        total_minutes < 17 * 60
        or (total_minutes == 17 * 60 and current.second == 0 and current.microsecond == 0)
    )
    is_evening_moment = (
        total_minutes == 22 * 60 and current.second == 0 and current.microsecond == 0
    )
    is_within_active = is_day_window or is_evening_moment

    is_tomorrow = False
    base_day = current.replace(hour=0, minute=0, second=0, microsecond=0)

    if total_minutes < 6 * 60:
        next_dt = base_day.replace(hour=6, minute=0)
    elif total_minutes < 17 * 60:
        next_slot_minutes = (total_minutes // 30 + 1) * 30
        next_dt = base_day.replace(
            hour=next_slot_minutes // 60,
            minute=next_slot_minutes % 60,
        )
    elif total_minutes < 22 * 60:
        next_dt = base_day.replace(hour=22, minute=0)
    else:
        is_tomorrow = True
        next_dt = (base_day + timedelta(days=1)).replace(hour=6, minute=0)

    time_str = next_dt.strftime("%H:%M")
    next_label = f"מחר {time_str}" if is_tomorrow else time_str
    seconds_until = max(0.0, (next_dt - current).total_seconds())

    return {
        "nextSyncDate": next_dt,
        "nextSyncIso": next_dt.isoformat(),
        "nextSyncLabel": next_label,
        "secondsUntilNextSync": seconds_until,
        "isWithinActiveWindow": is_within_active,
    }


def format_change_notification(change: dict[str, Any]) -> dict[str, str]:
    """Formats a cancellation or substitution change into clean Hebrew notification text."""
    ch_type = str(change.get("type") or "cancellation")
    ch_id = str(change.get("id") or "change")
    date_str = str(change.get("date") or "").strip()
    hour = change.get("hour", "")
    start_time = str(change.get("startTime") or "").strip()

    time_part = f"שעה {hour} ({start_time})" if start_time else f"שעה {hour}"
    base_body = f"{date_str} • {time_part}" if date_str else time_part

    if ch_type == "cancellation":
        # Cleanly hides subject name matching v2.4.0
        return {
            "kind": "cancellation",
            "title": "שיעור מבוטל במערכת",
            "body": base_body,
            "tag": f"techniwhen-change-{ch_id}",
            "url": "/?tab=changes",
        }

    subject = str(change.get("subject") or change.get("teacher") or "שיעור").strip()
    sub_teacher = str(change.get("substituteTeacher") or "").strip()
    body = f"{base_body} • מילוי מקום: {sub_teacher}" if sub_teacher else base_body
    return {
        "kind": "substitution",
        "title": f"החלפת מורה — {subject}",
        "body": body,
        "tag": f"techniwhen-change-{ch_id}",
        "url": "/?tab=changes",
    }


def format_exam_notification(exam: dict[str, Any], days: int) -> dict[str, str]:
    """Formats an upcoming exam (0-7 days away) into clean Hebrew notification text."""
    when_he = "היום" if days == 0 else ("מחר" if days == 1 else f"בעוד {days} ימים")
    subject = str(
        exam.get("inferredSubject") or exam.get("subject") or exam.get("title") or "מבחן"
    ).strip()
    day_of_week = str(exam.get("dayOfWeek") or "").strip()
    date_str = str(exam.get("date") or "").strip()
    start_time = str(exam.get("startTime") or "").strip()
    end_time = str(exam.get("endTime") or "").strip()
    room = str(exam.get("room") or "").strip()
    exam_id = str(exam.get("id") or "exam")

    head = f"{day_of_week} {date_str}".strip()
    time_part = f"{start_time}–{end_time}" if (start_time and end_time) else (start_time or end_time)
    parts = [p for p in (head, time_part, room) if p]

    return {
        "kind": "exam",
        "title": f"מבחן קרוב {when_he}: {subject}",
        "body": " • ".join(parts),
        "tag": f"techniwhen-exam-{exam_id}",
        "url": "/?tab=exams",
    }


def _http_get_json(url: str, timeout: float = 12.0) -> dict[str, Any]:
    req = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "TechniWhen-Python-Notifier/1.0",
        },
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        status = getattr(resp, "status", 200)
        if status < 200 or status >= 300:
            raise RuntimeError(f"HTTP {status} from {url}")
        raw = resp.read().decode("utf-8")
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise RuntimeError("Schedule API returned non-object JSON")
        return data


def _http_get_text(url: str, timeout: float = 12.0) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "he-IL,he;q=0.9,en;q=0.5",
            "User-Agent": "TechniWhen-Python-Notifier/1.0 (+https://techni.shahaf.site/)",
        },
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def _strip_html(raw: str) -> str:
    no_tags = re.sub(r"<[^>]+>", " ", raw)
    return normalize_whitespace(no_tags)


def _fetch_direct_shahaf_fallback(cls_id: int, timeout: float = 12.0) -> dict[str, Any]:
    """
    Lightweight fallback directly against https://techni.shahaf.site when local API
    is temporarily unreachable. Extracts basic cancellation/substitution rows.
    """
    changes_url = f"{UPSTREAM_SHAHAF_BASE}/?tab=changes&cls={urllib.parse.quote(str(cls_id))}"
    html = _http_get_text(changes_url, timeout=timeout)
    changes: list[dict[str, Any]] = []

    row_pattern = re.compile(
        r"<td[^>]*class=[\"'][^\"']*MsgCell[^\"']*[\"'][^>]*>(.*?)</td>",
        re.IGNORECASE | re.DOTALL,
    )
    for idx, m in enumerate(row_pattern.finditer(html)):
        text = _strip_html(m.group(1))
        if not text:
            continue
        is_cancel = "ביטול" in text or "מבוטל" in text
        is_sub = "מילוי מקום" in text or "החלפ" in text
        if not (is_cancel or is_sub):
            continue
        date_m = re.search(r"(\d{1,2})[./](\d{1,2})[./](\d{2,4})", text)
        date_str = date_m.group(0) if date_m else ""
        hour_m = re.search(r"שעה\s*(\d+)", text)
        hour = int(hour_m.group(1)) if hour_m else 0
        ch_type = "cancellation" if is_cancel else "substitution"
        changes.append(
            {
                "id": f"shahaf-{cls_id}-{ch_type}-{date_str}-{hour}-{idx}",
                "date": date_str,
                "isoDate": "",
                "dayOfWeek": "",
                "hour": hour,
                "startTime": "",
                "endTime": "",
                "type": ch_type,
                "subject": "",
                "teacher": "",
                "substituteTeacher": None,
                "room": None,
                "rawText": text,
            }
        )

    return {
        "cls": cls_id,
        "className": f"כיתה {cls_id}",
        "lastUpdated": "",
        "fetchedAt": utc_now_iso(),
        "source": "upstream-fallback",
        "changes": changes,
        "exams": [],
    }


def fetch_schedule_bundle(
    cls_id: int,
    *,
    schedule_api_base: Optional[str] = None,
    cached_bundle: Optional[dict[str, Any]] = None,
    timeout: float = 12.0,
) -> dict[str, Any]:
    """
    Fetches schedule bundle from {SCHEDULE_API_BASE}/api/schedule?cls={cls_id}&fresh=1.
    Falls back to FALLBACK_SCHEDULE_API_BASE, then direct techni.shahaf.site, then local cache.
    """
    primary_base = (
        schedule_api_base
        or os.environ.get("SCHEDULE_API_BASE")
        or DEFAULT_SCHEDULE_API_BASE
    ).rstrip("/")
    query = f"/api/schedule?cls={urllib.parse.quote(str(cls_id))}&fresh=1"

    errors: list[str] = []
    candidates = [primary_base]
    fallback_base = (os.environ.get("FALLBACK_SCHEDULE_API_BASE") or "").strip().rstrip("/")
    if fallback_base and fallback_base not in candidates:
        candidates.append(fallback_base)

    for base in candidates:
        url = f"{base}{query}"
        try:
            return _http_get_json(url, timeout=timeout)
        except Exception as exc:
            errors.append(f"{url}: {exc}")

    # Direct upstream fallback
    try:
        return _fetch_direct_shahaf_fallback(cls_id, timeout=timeout)
    except Exception as exc:
        errors.append(f"{UPSTREAM_SHAHAF_BASE}: {exc}")

    # Local SQLite cached bundle fallback
    if isinstance(cached_bundle, dict) and int(cached_bundle.get("cls", -1)) == cls_id:
        fallback_copy = dict(cached_bundle)
        fallback_copy["source"] = "local-cache"
        return fallback_copy

    raise RuntimeError("Failed to fetch schedule: " + " | ".join(errors))


class ScheduleChecker:
    """Runs schedule check cycles, diffs changes/exams without spam, and dispatches alerts."""

    def __init__(
        self,
        storage: NotifierStorage,
        push_sender: PushSender,
        *,
        schedule_api_base: Optional[str] = None,
        fetch_fn: Optional[Callable[[int, Optional[dict[str, Any]]], dict[str, Any]]] = None,
        now_fn: Optional[Callable[[], datetime]] = None,
    ) -> None:
        self.storage = storage
        self.push_sender = push_sender
        self.schedule_api_base = (
            schedule_api_base
            or os.environ.get("SCHEDULE_API_BASE")
            or DEFAULT_SCHEDULE_API_BASE
        ).rstrip("/")
        self._fetch_fn = fetch_fn
        self._now_fn = now_fn or datetime.now
        self._check_lock = threading.Lock()

    def _fetch(self, cls_id: int, cached_bundle: Optional[dict[str, Any]]) -> dict[str, Any]:
        if self._fetch_fn is not None:
            return self._fetch_fn(cls_id, cached_bundle)
        return fetch_schedule_bundle(
            cls_id,
            schedule_api_base=self.schedule_api_base,
            cached_bundle=cached_bundle,
        )

    def check_client(
        self,
        client_id: Optional[str] = None,
        *,
        force: bool = False,
    ) -> dict[str, Any]:
        """Executes one sync/diff/notify cycle for a client."""
        with self._check_lock:
            now = self._now_fn()
            checked_at = utc_now_iso()
            resolved_client = (
                client_id.strip()
                if isinstance(client_id, str) and client_id.strip()
                else self.storage.get_primary_client_id()
            )
            state = self.storage.get_or_create_app_state(resolved_client)
            settings = normalize_settings(state.get("settings"))
            cls_id = int(state["cls_id"])

            if not force and not settings.get("backgroundSyncEnabled", True):
                self.storage.update_sync_state(
                    resolved_client,
                    last_sync_at=checked_at,
                    last_status="skipped_window",
                    clear_error=True,
                )
                return {
                    "ok": True,
                    "skipped": True,
                    "reason": "disabled",
                    "checkedAt": checked_at,
                    "clsId": cls_id,
                    "newChangesCount": 0,
                    "newExamsCount": 0,
                    "webPushSent": 0,
                    "desktopToastSent": 0,
                    "lastUpdated": state.get("last_updated") or "",
                }

            window = should_run_background_sync(now, state.get("last_evening_sync_date"))
            if not force and not window.allowed:
                self.storage.update_sync_state(
                    resolved_client,
                    last_sync_at=checked_at,
                    last_status="skipped_window",
                    clear_error=True,
                )
                return {
                    "ok": True,
                    "skipped": True,
                    "reason": window.reason,
                    "checkedAt": checked_at,
                    "clsId": cls_id,
                    "newChangesCount": 0,
                    "newExamsCount": 0,
                    "webPushSent": 0,
                    "desktopToastSent": 0,
                    "lastUpdated": state.get("last_updated") or "",
                }

            try:
                bundle = self._fetch(cls_id, state.get("cached_bundle"))
            except Exception as exc:
                err_msg = str(exc)[:400]
                self.storage.update_sync_state(
                    resolved_client,
                    last_sync_at=checked_at,
                    last_status="error",
                    last_error=err_msg,
                )
                return {
                    "ok": False,
                    "checkedAt": checked_at,
                    "clsId": cls_id,
                    "newChangesCount": 0,
                    "newExamsCount": 0,
                    "webPushSent": 0,
                    "desktopToastSent": 0,
                    "lastUpdated": state.get("last_updated") or "",
                    "error": err_msg,
                }

            filters = settings.get("subjectFilters") or {}
            raw_changes = bundle.get("changes") if isinstance(bundle.get("changes"), list) else []
            raw_exams = bundle.get("exams") if isinstance(bundle.get("exams"), list) else []

            filtered_changes = filter_changes(raw_changes, filters)
            filtered_exams = filter_exams(raw_exams, filters)

            # Diff changes using explicit has_seeded flag (NOT len == 0!)
            has_seeded = bool(state.get("has_seeded", False))
            seen_list: list[str] = list(state.get("seen_change_ids") or [])
            seen_set = set(seen_list)
            new_changes: list[dict[str, Any]] = []

            for ch in filtered_changes:
                ch_id = str(ch.get("id") or "").strip()
                if not ch_id:
                    continue
                if ch_id not in seen_set:
                    seen_set.add(ch_id)
                    seen_list.append(ch_id)
                    if has_seeded:
                        new_changes.append(ch)

            # Diff upcoming exams using configured examReminderDays (default [7] for backward compat, or user thresholds like [7, 3, 1])
            notified_exam_list: list[str] = list(state.get("notified_exam_ids") or [])
            notified_exam_set = set(notified_exam_list)
            raw_days = settings.get("examReminderDays")
            if isinstance(raw_days, list) and len(raw_days) > 0:
                thresholds = sorted(
                    {
                        int(d)
                        for d in raw_days
                        if isinstance(d, (int, float)) and 0 <= int(d) <= 14
                    }
                )
            else:
                thresholds = [7]
            if not thresholds:
                thresholds = [7]
            new_exams: list[tuple[dict[str, Any], int]] = []

            for ex in filtered_exams:
                ex_id = str(ex.get("id") or "").strip()
                iso_date = str(ex.get("isoDate") or "").strip()
                if not ex_id or not iso_date:
                    continue
                days = get_days_until_iso_date(iso_date, now)
                if days < 0:
                    continue
                bucket = next((t for t in thresholds if days <= t), None)
                if bucket is None:
                    continue
                dedupe_key = ex_id if thresholds == [7] else f"{ex_id}_d{bucket}"
                if dedupe_key not in notified_exam_set and ex_id not in notified_exam_set:
                    notified_exam_set.add(dedupe_key)
                    notified_exam_list.append(dedupe_key)
                    new_exams.append((ex, days))

            last_updated = str(bundle.get("lastUpdated") or "")
            evening_date_update = window.date_key if window.is_evening_slot else None

            self.storage.update_sync_state(
                resolved_client,
                seen_change_ids=seen_list,
                notified_exam_ids=notified_exam_list,
                has_seeded=True,
                last_evening_sync_date=evening_date_update,
                last_sync_at=checked_at,
                last_status="ok",
                clear_error=True,
                last_updated=last_updated,
                cached_bundle=bundle,
            )

            web_push_sent = 0
            desktop_toast_sent = 0

            # Deliver change notifications
            if settings.get("notifyChanges", True) and new_changes:
                if len(new_changes) <= 3:
                    to_send = [format_change_notification(ch) for ch in new_changes]
                else:
                    first = new_changes[0]
                    to_send = [
                        {
                            "kind": "changes_summary",
                            "title": f"{len(new_changes)} שינויים חדשים במערכת",
                            "body": f"נמצאו {len(new_changes)} עדכונים חדשים ב-{first.get('date', '')}".strip(),
                            "tag": f"techniwhen-changes-{first.get('id', 'batch')}",
                            "url": "/?tab=changes",
                        }
                    ]

                for msg in to_send:
                    res = self.push_sender.send_notification(
                        title=msg["title"],
                        body=msg["body"],
                        kind=msg["kind"],
                        tag=msg["tag"],
                        url=msg["url"],
                        client_id=resolved_client,
                    )
                    web_push_sent += int(res["webPushSent"])
                    if res["desktopToastSent"]:
                        desktop_toast_sent += 1

            # Deliver upcoming exam notifications
            if settings.get("notifyExamsWeek", True) and new_exams:
                if len(new_exams) <= 3:
                    exam_msgs = [format_exam_notification(ex, days) for ex, days in new_exams]
                else:
                    first_ex, first_days = new_exams[0]
                    first_fmt = format_exam_notification(first_ex, first_days)
                    exam_msgs = [
                        {
                            "kind": "exam",
                            "title": f"{len(new_exams)} מבחנים קרובים בשבוע הקרוב",
                            "body": f"הקרוב ביותר: {first_fmt['title']} ({first_fmt['body']})",
                            "tag": first_fmt["tag"],
                            "url": "/?tab=exams",
                        }
                    ]

                for msg in exam_msgs:
                    res = self.push_sender.send_notification(
                        title=msg["title"],
                        body=msg["body"],
                        kind=msg["kind"],
                        tag=msg["tag"],
                        url=msg["url"],
                        client_id=resolved_client,
                    )
                    web_push_sent += int(res["webPushSent"])
                    if res["desktopToastSent"]:
                        desktop_toast_sent += 1

            return {
                "ok": True,
                "checkedAt": checked_at,
                "clsId": cls_id,
                "newChangesCount": len(new_changes),
                "newExamsCount": len(new_exams),
                "webPushSent": web_push_sent,
                "desktopToastSent": desktop_toast_sent,
                "lastUpdated": last_updated,
            }

    def check_all_clients(self, *, force: bool = False) -> list[dict[str, Any]]:
        clients = self.storage.list_all_client_ids()
        if not clients:
            clients = ["default"]
        return [self.check_client(cid, force=force) for cid in clients]


class BackgroundScheduler:
    """
    Daemon thread enforcing the battery-saving sync cadence:
    - Once per 30-minute slot between 06:00 and 17:15
    - Once at 22:00 (22:00–22:59, tracked via last_evening_sync_date)
    - Silent 17:16–21:59 and 23:00–05:59
    """

    def __init__(
        self,
        checker: ScheduleChecker,
        *,
        poll_interval_seconds: float = 30.0,
    ) -> None:
        self.checker = checker
        self.poll_interval_seconds = max(1.0, float(poll_interval_seconds))
        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._last_day_slot: dict[str, str] = {}

    @property
    def is_running(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    def start(self) -> None:
        if self.is_running:
            return
        self._stop_event.clear()
        self._thread = threading.Thread(
            target=self._run_loop,
            name="techniwhen-scheduler",
            daemon=True,
        )
        self._thread.start()

    def stop(self, timeout: float = 5.0) -> None:
        self._stop_event.set()
        if self._thread is not None:
            self._thread.join(timeout=timeout)
            self._thread = None

    def _run_loop(self) -> None:
        logger.info("Background scheduler thread started.")
        while not self._stop_event.is_set():
            try:
                self._tick()
            except Exception as exc:
                logger.warning("Scheduler tick error: %s", exc)
            self._stop_event.wait(timeout=self.poll_interval_seconds)
        logger.info("Background scheduler thread stopped.")

    def _tick(self) -> None:
        now = self.checker._now_fn()
        clients = self.checker.storage.list_all_client_ids()
        if not clients:
            clients = ["default"]

        for cid in clients:
            state = self.checker.storage.get_or_create_app_state(cid)
            settings = normalize_settings(state.get("settings"))
            if not settings.get("backgroundSyncEnabled", True):
                continue

            decision = should_run_background_sync(now, state.get("last_evening_sync_date"))
            if not decision.allowed:
                continue

            if decision.is_evening_slot:
                self.checker.check_client(cid, force=False)
                continue

            # Daytime window: run once per 30-minute slot (06:00, 06:30, ..., 17:00)
            slot_index = (now.hour * 60 + now.minute) // 30
            slot_key = f"{decision.date_key}:{slot_index}"
            if self._last_day_slot.get(cid) != slot_key:
                self._last_day_slot[cid] = slot_key
                self.checker.check_client(cid, force=False)
