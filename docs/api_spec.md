# TechniWhen (`techni.shahaf.site`) — API & Data Parsing Specification

## 1. Platform & Architecture Overview

- **Base URL**: `https://techni.shahaf.site/`
- **School Tenant**: `המכללה הטכנולוגית של חיל האוויר - חיפה` (`ShfSchoolSite` ASP.NET Core / IIS 10.0)
- **Rendering Mechanism**: **Server-Side Rendered (SSR) HTML** over stateless `HTTP GET` query parameters.
  - There are **no separate JSON or XHR/REST endpoints**. All schedule grids, changes, exams, events, and announcements are rendered directly into clean semantic HTML inside `<section class="card mb-3 tt-module" dir="rtl">`.
  - The client-side scripts (`/js/timetable.a0qm65rj6w.js` and `/js/site.i4vi9lui0v.js`) only add mobile single-day column toggling (`.tt-day-active`) and auto-submit on `<select name="cls">` change.

### HTTP Request & Response Contract

| Property | Value |
|---|---|
| **HTTP Method** | `GET` |
| **Endpoint Pattern** | `https://techni.shahaf.site/?tab={tab}&cls={clsId}[&week={weekOffset}]` |
| **Required Request Headers** | Standard `User-Agent` and `Accept: text/html,application/xhtml+xml` (`Accept-Encoding: gzip` supported) |
| **Response Content-Type** | `text/html; charset=utf-8` |
| **Authentication** | None required (public read access for all classes and tabs) |
| **Server Cookie Behavior** | Responses include `Set-Cookie: tt_cls_13256={clsId}; path=/; secure; samesite=none; httponly`. Always pass `cls={clsId}` explicitly in the URL query string so requests remain 100% stateless without needing a cookie jar. |

---

## 2. Complete Class Mapping (`cls` IDs)

Classes are represented by a non-sequential integer `cls` parameter inside `<select id="tt-cls-13256" name="cls">`.

> **Important**: `cls` IDs are **not** contiguous (`ט'-5` is `37`, `י'-1` starts at `8`, `י-6` is `39`, `יא'-1` starts at `16`, `יא-6` is `44`, `יב'-1` starts at `23`, `יב'-6` is `45`). The Android app must use the exact `cls` ID table below (also saved in `docs/samples/classes_mapping.json`) and may optionally refresh options from `select[name=cls] > option` when online.

### Grades ט' through יב' (9th – 12th Grade — 23 Classes)

| Grade (שכבה) | Class # | `cls` ID | Raw `<option>` Text | Normalized Display Name | Sample URL |
|---|---|---|---|---|---|
| **ט'** (9th) | 1 | `1` | `ט' - 1` | `ט' - 1` | `https://techni.shahaf.site/?tab=changestable&cls=1` |
| **ט'** (9th) | 2 | `2` | `ט' - 2` | `ט' - 2` | `https://techni.shahaf.site/?tab=changestable&cls=2` |
| **ט'** (9th) | 3 | `3` | `ט' - 3` | `ט' - 3` | `https://techni.shahaf.site/?tab=changestable&cls=3` |
| **ט'** (9th) | 4 | `4` | `ט' - 4` | `ט' - 4` | `https://techni.shahaf.site/?tab=changestable&cls=4` |
| **ט'** (9th) | 5 | `37` | `ט' - 5` | `ט' - 5` | `https://techni.shahaf.site/?tab=changestable&cls=37` |
| **י'** (10th) | 1 | `8` | `י' - 1` | `י' - 1` | `https://techni.shahaf.site/?tab=changestable&cls=8` |
| **י'** (10th) | 2 | `9` | `י' - 2` | `י' - 2` | `https://techni.shahaf.site/?tab=changestable&cls=9` |
| **י'** (10th) | 3 | `10` | `י' - 3` | `י' - 3` | `https://techni.shahaf.site/?tab=changestable&cls=10` |
| **י'** (10th) | 4 | `11` | `י' - 4` | `י' - 4` | `https://techni.shahaf.site/?tab=changestable&cls=11` |
| **י'** (10th) | 5 | `12` | `י' - 5` | `י' - 5` | `https://techni.shahaf.site/?tab=changestable&cls=12` |
| **י'** (10th) | 6 | `39` | `י - 6` | `י' - 6` | `https://techni.shahaf.site/?tab=changestable&cls=39` |
| **יא'** (11th) | 1 | `16` | `יא'- 1` | `יא' - 1` | `https://techni.shahaf.site/?tab=changestable&cls=16` |
| **יא'** (11th) | 2 | `17` | `יא'- 2` | `יא' - 2` | `https://techni.shahaf.site/?tab=changestable&cls=17` |
| **יא'** (11th) | 3 | `18` | `יא'- 3` | `יא' - 3` | `https://techni.shahaf.site/?tab=changestable&cls=18` |
| **יא'** (11th) | 4 | `19` | `יא'- 4` | `יא' - 4` | `https://techni.shahaf.site/?tab=changestable&cls=19` |
| **יא'** (11th) | 5 | `20` | `יא'- 5` | `יא' - 5` | `https://techni.shahaf.site/?tab=changestable&cls=20` |
| **יא'** (11th) | 6 | `44` | `יא- 6` | `יא' - 6` | `https://techni.shahaf.site/?tab=changestable&cls=44` |
| **יב'** (12th) | 1 | `23` | `יב'- 1` | `יב' - 1` | `https://techni.shahaf.site/?tab=changestable&cls=23` |
| **יב'** (12th) | 2 | `24` | `יב'- 2` | `יב' - 2` | `https://techni.shahaf.site/?tab=changestable&cls=24` |
| **יב'** (12th) | 3 | `25` | `יב'- 3` | `יב' - 3` | `https://techni.shahaf.site/?tab=changestable&cls=25` |
| **יב'** (12th) | 4 | `26` | `יב'- 4` | `יב' - 4` | `https://techni.shahaf.site/?tab=changestable&cls=26` |
| **יב'** (12th) | 5 | `27` | `יב'- 5` | `יב' - 5` | `https://techni.shahaf.site/?tab=changestable&cls=27` |
| **יב'** (12th) | 6 | `45` | `יב'- 6` | `יב' - 6` | `https://techni.shahaf.site/?tab=changestable&cls=45` |

### Additional College Classes in Dropdown (יג' – יד')

Also present in `<select name="cls">` (can be hidden or grouped separately if the UI only targets ט'–יב'):
- **יג'**: `29` (`יג'- 1`), `30` (`יג'- 2`), `31` (`יג'- 3`), `32` (`יג'- 4`)
- **יד'**: `34` (`יד'- 1`), `35` (`יד'- 2`), `36` (`יד'- 3`)

---

## 3. Endpoints & Tab Views (`tab` Parameter)

All views share the base URL `https://techni.shahaf.site/` and accept `cls={clsId}` and `tab={tabName}`:

| `tab` Value | Hebrew Tab Title | Description & Use in App | Supports `&week={int}`? | Sample File in `docs/samples/` |
|---|---|---|---|---|
| `changestable` | **מערכת ושינויים** | **Primary Schedule + Live Changes Grid**. 6-day (Sun–Fri) × 11-hour (0–10) table containing regular lessons (`.TTLesson`) overlaid with live cancellations (`.TableFreeChange`), teacher substitutions (`.TableFillChange`), exams (`.TableExamChange`), and events (`.TableEventChange`). | Yes (`week=-1`, `0`/omitted, `1`, `2`, ...) | `cls24_changestable.html`, `cls24_changestable_week1.html`, `cls1_changestable.html`, `cls8_changestable.html`, `cls16_changestable.html` |
| `timetable` | **מערכת שעות** | **Baseline Weekly Schedule Grid**. Same `table.TTTable` structure as `changestable`, but shows only the regular baseline `.TTLesson` entries without any `.TTChange` overrides. Useful when a `.TTChange` (like an exam or cancellation) replaces a regular lesson in `changestable` and the app wants to know the underlying baseline lesson. | Yes | `cls24_timetable.html` |
| `changes` | **שינויים** | **Upcoming Changes List**. Flat `<ul class="tt-changes-list">` of `<li class="ChangesInfo">` items for today and upcoming days (cancellations and teacher/room substitutions). | No | `cls24_changes.html` |
| `exams` | **מבחנים** (`לוח מבחנים`) | **Upcoming Exams Schedule**. Flat chronological `<ul class="tt-changes-list">` of all upcoming exams for the class, with exact date (`DD.MM.YYYY`), title/subject, start/end lesson hours, target classes, teacher group, and room. | No | `cls24_exams.html` |
| `events` | **אירועים** | **Upcoming School Events**. Flat chronological `<ul class="tt-changes-list">` of school events, lectures, trips, and Bagrut dates with date (`DD.MM.YYYY`), title, lesson hours, and classes. | No | `cls24_events.html` |
| `messages` | **הודעות כלליות** | **General Messages**. Shows `<div class="EmptyList">אין הודעות</div>` or message cells (`.MsgCell`). | No | `cls24_messages.html` |

---

## 4. Bell Schedule (Lesson Number to Clock Time Mapping)

Every grid row in `table.TTTable` starts with `<td class="CName">` containing the lesson hour index (`0`–`10`) and two `<span class="hour-time">` elements (start time and end time):

```html
<td class="CName"><b>1<br/><span class="hour-time">08:10</span><br/><span class="hour-time">08:55</span></b></td>
```

| Lesson Hour (`שיעור`) | Start Time | End Time | Notes |
|---|---|---|---|
| **0** | `07:25` | `08:10` | Zero hour (שעת אפס) |
| **1** | `08:10` | `08:55` | 1st period |
| **2** | `08:55` | `09:40` | 2nd period (followed by 15m break `09:40–09:55`) |
| **3** | `09:55` | `10:40` | 3rd period |
| **4** | `10:40` | `11:25` | 4th period (followed by 5m break `11:25–11:30`) |
| **5** | `11:30` | `12:15` | 5th period |
| **6** | `12:15` | `13:00` | 6th period (followed by 40m lunch break `13:00–13:40`) |
| **7** | `13:40` | `14:25` | 7th period |
| **8** | `14:25` | `15:10` | 8th period (followed by 5m break `15:10–15:15`) |
| **9** | `15:15` | `16:00` | 9th period |
| **10** | `16:00` | `16:45` | 10th period |

> **Why this table matters for Exams & Events**: The `exams`, `events`, and `changes` lists specify times by lesson number (e.g. `משיעור 1 עד שיעור 5` or `משיעור 3 עד שיעור 4` or `שיעור 2`). By looking up `startTime` of the start lesson and `endTime` of the end lesson in this table, the app converts `משיעור 1 עד שיעור 5` into **`08:10 – 12:15`** and `משיעור 3 עד שיעור 4` into **`09:55 – 11:25`**.

---

## 5. HTML Structure & Parsing Rules

### 5.1 Last Updated Timestamp (`.UpdateDate`)

Present at the bottom of every tab inside `<div class="UpdateDate">`:
```html
<div class="UpdateDate">
    מעודכן ל: 18.11.2026, שעה: 15:14
</div>
```
- **Regex**: `מעודכן ל:\s*(\d{2}\.\d{2}\.\d{4}),\s*שעה:\s*(\d{2}:\d{2})`
- Group 1: Date (`18.11.2026`), Group 2: Time (`15:14`).

---

### 5.2 Weekly Grid (`tab=changestable` and `tab=timetable`)

Selector: `section.tt-module table.TTTable`

#### A. Day Column Headers (`tr:first-child > td.CTitle[data-day]`)
```html
<td class="CTitle" data-day="0">יום ראשון 15.11</td>
<td class="CTitle" data-day="1"><span>יום שני 16.11</span> <span class="Holiday">יום הזיכרון לדוד בן גוריון</span></td>
```
- `data-day`: `"0"` (Sunday / יום ראשון) through `"5"` (Friday / יום שישי).
- If `<span class="Holiday">` is present, extract its text as `holidayName` and the preceding `<span>` (or text node) as the day header.
- **Day Header Regex**: `^(יום\s+\S+)\s+(\d{2}\.\d{2})$` -> Group 1: `dayName` (`יום ראשון`), Group 2: `dateShort` (`15.11`).

#### B. Lesson Cells (`tr > td.TTCell[data-day]`)
Each `<tr>` after the header row represents one lesson hour:
- Extract `hour` (`0`–`10`), `startTime`, and `endTime` from `td.CName`.
- For each `td.TTCell[data-day="{dayIndex}"]`, iterate over its child `<div>` elements:

##### 1. Regular Lessons (`div.TTLesson`)
```html
<!-- With room -->
<div class="TTLesson"><b>אנגלית-4 יח&quot;ל</b>&nbsp;&nbsp;(40 יב-2)<br/>כהן דנה</div>

<!-- Without room -->
<div class="TTLesson"><b>מעבדת רובוטיקה ובקרים</b><br/>לוי יואב</div>
```
- **Subject**: Text of `<b>` inside `.TTLesson` (e.g., `אנגלית-4 יח"ל`).
- **Room (optional)**: Text between `</b>` and `<br/>`, stripped of `&nbsp;` (`\u00a0`), whitespace, and outer parentheses `(...)` (e.g., `40 יב-2` or `06 מע' רובוטיקה`).
- **Teacher**: Text after `<br/>` (e.g., `כהן דנה`).

##### 2. In-Cell Schedule Changes (`div.TTChange`)
Every change inside a cell has class `TTChange` plus a specific type class that determines its category and highlight color:

| CSS Class | Server Highlight | Category | HTML Pattern & Parsing Rules |
|---|---|---|---|
| `TableFreeChange` | Red (`#ff0000`), white text | **ביטולים בשיעורים** (Lesson Cancellation) | `<div class="TTChange TableFreeChange">ביטול היסטוריה, מזרחי נועה</div>`<br/>**Regex**: `^ביטול\s+(.+?),\s*(.+)$`<br/>- Group 1: `subject` (`היסטוריה`)<br/>- Group 2: `teacher` (`מזרחי נועה`) |
| `TableFillChange` | Lime (`#00ff00`), black text | **החלפות מורה / מילוי מקום** (Teacher Substitution / Room Change) | `<div class="TTChange TableFillChange">לוי יואב &lt;- אברהם תומר 06 מע&#39; רובוטיקה </div>`<br/>`<div class="TTChange TableFillChange">פרץ רון &lt;- לוי יואב </div>`<br/>After HTML unescaping (`&lt;-` -> `<-`):<br/>**Format**: `{originalTeacher} <- {substituteTeacher} [optionalRoom]`<br/>- Left of `<-`: **Original (absent) teacher** (`לוי יואב`)<br/>- Right of `<-`: **Substitute teacher** (`אברהם תומר`) followed optionally by the room name (`06 מע' רובוטיקה`).<br/>- **Room Separation Regex** on right side of `<-`: `^([^\d]+?)(?:\s+(\d+.*))?$` (since room identifiers in Techni start with a 2-digit room number like `06 מע' רובוטיקה`, `40 יב-2`, `56 יב 4`, or `מדסיה`). You can also cross-reference `tab=changes` where `חדר:` is explicitly delimited! |
| `TableExamChange` | Yellow (`#ffff00`), black text | **מבחן במערכת** (In-Grid Exam) | `<div class="TTChange TableExamChange">מבחן ברובוטיקה ובקרים יב1+ יב2, 52 הקבצה יב-1<br/>לקבוצה של ביטון שירה</div>`<br/>- Line 1 (before `<br/>`): `{examTitle}, {room}` (split on last `, `)<br/>- Line 2 (after `<br/>`): `לקבוצה של {teacher}` |
| `TableEventChange` | Silver (`#c0c0c0`), black text | **אירוע במערכת** (In-Grid Event) | `<div class="TTChange TableEventChange">הרצאה בנושא סמים- שכבת יא</div>`<br/>- Plain text of the event title. |
| `TableRemoteChange` | Orange (`#ffa500`), white text | **שיעור מרחוק** (Remote Lesson) | Text / optional `.remote-lesson-link` inside the div. |

---

### 5.3 Flat Changes List (`tab=changes`)

URL: `https://techni.shahaf.site/?tab=changes&cls={clsId}`
Selector: `section.tt-module ul.tt-changes-list > li.ChangesInfo`

Sample (`cls=24`):
```html
<ul class="list-unstyled tt-changes-list mb-0">
    <li class="ChangesInfo">18.11.2026,  שיעור 2, כהן דנה, ביטול שעור</li>
    <li class="ChangesInfo">18.11.2026,  שיעור 7, לוי יואב,  מילוי מקום אברהם תומר, חדר: 06 מע&#39; רובוטיקה</li>
    <li class="ChangesInfo">18.11.2026,  שיעור 9, לוי יואב,  מילוי מקום אברהם תומר, חדר: 06 מע&#39; רובוטיקה</li>
</ul>
```
Sample (`cls=1`):
```html
<ul class="list-unstyled tt-changes-list mb-0">
    <li class="ChangesInfo">18.11.2026,  שיעור 5, דהן עומר,  מילוי מקום פרידמן מאיה</li>
    <li class="ChangesInfo">19.11.2026,  שיעור 1, יוסף אורי, ביטול שעור</li>
</ul>
```
If there are no changes, the server renders:
```html
<div class="EmptyList py-3">אין שינויים</div>
```

#### Parsing Regexes for `tab=changes`:
1. **Lesson Cancellation (`ביטולים בשיעורים`)**:
   - **Regex**: `^(\d{2}\.\d{2}\.\d{4}),\s*שיעור\s*(\d+),\s*([^,]+),\s*ביטול שעור$`
   - Group 1: `date` (`18.11.2026`)
   - Group 2: `hour` (`2`) -> lookup in Bell Schedule (`08:55–09:40`)
   - Group 3: `teacher` (`כהן דנה`)
   - *(Note: To also get the cancelled lesson's **subject name**, match `(date, hour, teacher)` against `tab=changestable` `.TableFreeChange` (`ביטול אנגלית-4 יח"ל, כהן דנה`) or `tab=timetable` `.TTLesson`!)*

2. **Teacher Substitution (`החלפות מורה`)**:
   - **Regex**: `^(\d{2}\.\d{2}\.\d{4}),\s*שיעור\s*(\d+),\s*([^,]+),\s*מילוי מקום\s*([^,]+?)(?:,\s*חדר:\s*(.+))?$`
   - Group 1: `date` (`18.11.2026`)
   - Group 2: `hour` (`7`) -> lookup in Bell Schedule (`13:40–14:25`)
   - Group 3: `originalTeacher` (`לוי יואב`)
   - Group 4: `substituteTeacher` (`אברהם תומר`)
   - Group 5 (optional): `room` (`06 מע' רובוטיקה`)

---

### 5.4 Exams Schedule (`לוח מבחנים` — `tab=exams`)

URL: `https://techni.shahaf.site/?tab=exams&cls={clsId}`
Selector: `section.tt-module ul.tt-changes-list > li.ChangesInfo`

Sample (`cls=24` & `cls=1`):
```html
<li class="ChangesInfo">23.11.2026, <b>מבחן DR1 פרויקטים</b> משיעור 1 עד שיעור 5 לכיתות: יב&#39;- 2 בקבוצה של ביטון שירה, חדר: 05 מע&#39; פנאו&#39; ואטומציה</li>
<li class="ChangesInfo">25.11.2026, <b>מבחן תרמודינמיקה יב1+ יב2  כולל תוספת זמן</b> משיעור 3 עד שיעור 5 לכיתות: יב&#39;- 2 בקבוצה של ביטון שירה, חדר: 20 מע&#39; מחשבים</li>
<li class="ChangesInfo">17.12.2026, <b>מבחן מתכונת לשון עולים יב</b> משיעור 1 עד שיעור 5 לכיתות: יב&#39;- 1...יב&#39;- 5 בקבוצה של כץ יעל</li>
<li class="ChangesInfo">01.12.2026, <b>מבחן ברובוטיקה שכבה ט&#39;</b> שיעור 3 לכיתות: ט&#39;-1 בקבוצה של אברהם תומר</li>
```

#### Exact Parsing Algorithm for Each `<li class="ChangesInfo">` in `tab=exams`:
1. **Exam Title / Subject**: Extract text of `<b>...</b>` inside the `<li>` (e.g. `מבחן תרמודינמיקה יב1+ יב2  כולל תוספת זמן`).
   - To extract a clean **Subject** name from the title: strip leading `מבחן ב` or `מבחן ` (e.g., `מבחן בפיזיקה שכבה יב` -> Subject: `פיזיקה`, Full details/topic: `מבחן בפיזיקה שכבה יב`).
2. **Full Text Regex** (matching `li.text()`):
   ```regex
   ^(\d{2}\.\d{2}\.\d{4}),\s*(.+?)\s+(?:משיעור\s*(\d+)\s*עד\s*שיעור\s*(\d+)|שיעור\s*(\d+))\s+לכיתות:\s*(.+?)(?:\s+בקבוצה של\s*([^,]+?))?(?:,\s*חדר:\s*(.+))?$
   ```
   - **Group 1 (`date`)**: `DD.MM.YYYY` (e.g. `23.11.2026`). Parse with `DateTimeFormatter.ofPattern("dd.MM.yyyy")` to get `LocalDate` and Hebrew day of week (`יום ראשון` – `יום שישי`).
   - **Group 2 (`title`)**: Matches the `<b>` text (prefer extracting `li.selectFirst("b")?.text()` directly so spacing is exact).
   - **Group 3 & 4 (`startHour`, `endHour`)** OR **Group 5 (`singleHour`)**:
     - If Group 3 & 4 matched: `startHour = Group 3`, `endHour = Group 4`.
     - If Group 5 matched (`שיעור 3`): `startHour = Group 5`, `endHour = Group 5`.
     - Map `startHour` -> `bellSchedule[startHour].startTime` and `endHour` -> `bellSchedule[endHour].endTime` (e.g. `משיעור 1 עד שיעור 5` -> `08:10 – 12:15`).
   - **Group 6 (`targetClasses`)**: e.g. `יב'- 2` or `יב'- 1...יב'- 5`.
   - **Group 7 (`teacherGroup`, optional)**: Teacher's group name, e.g. `ביטון שירה`.
   - **Group 8 (`room`, optional)**: Exam room, e.g. `05 מע' פנאו' ואטומציה` or `20 מע' מחשבים`.

---

### 5.5 School Events (`אירועים` — `tab=events`)

URL: `https://techni.shahaf.site/?tab=events&cls={clsId}`
Selector: `section.tt-module ul.tt-changes-list > li.ChangesInfo`

Real sample (`cls=24`):
```html
<li class="ChangesInfo">29.11.2026, <b>מצגת על פצועי צהל בהובלת מועצת תלמידים</b> שיעור 1 לכיתות: ט&#39;-1...ט&#39;-5, י-6, י&#39;-1...י&#39;-5, יא&#39;- 1...יא&#39;- 5, יא- 6, יב&#39;- 1...יב&#39;- 6, תגבור פרטני</li>
<li class="ChangesInfo">29.11.2026, <b>הרצאה פצועי צהל- שכבת יא+יב</b> משיעור 3 עד שיעור 4 לכיתות: יא&#39;- 1...יא&#39;- 5, יא- 6, יב&#39;- 1...יב&#39;- 5</li>
<li class="ChangesInfo">01.12.2026, <b>בגרות באנגלית דבורה לשכבה יב</b> משיעור 1 עד שיעור 10 לכיתות: יב&#39;- 1...יב&#39;- 6</li>
```

- Uses the **exact same HTML structure and regex** as `tab=exams`!
- `<b>` contains the event title (`הרצאה פצועי צהל- שכבת יא+יב`), followed by `משיעור X עד שיעור Y` or `שיעור X`, and `לכיתות: ...`.

---

## 6. Live 5-Minute Polling & Offline Caching Design for Android

1. **Data Fetching per Sync Cycle (for selected `cls`)**:
   - Execute 4 lightweight parallel HTTP `GET` requests for the user's selected `cls` (e.g., `cls=24`):
     1. `https://techni.shahaf.site/?tab=changestable&cls={cls}` (Current week schedule + in-grid changes + bell schedule + `UpdateDate`)
     2. `https://techni.shahaf.site/?tab=changestable&cls={cls}&week=1` (Next week schedule + in-grid changes)
     3. `https://techni.shahaf.site/?tab=changes&cls={cls}` (Structured list of today/upcoming cancellations & substitutions)
     4. `https://techni.shahaf.site/?tab=exams&cls={cls}` (Full upcoming exam calendar)
     5. `https://techni.shahaf.site/?tab=events&cls={cls}` (Full upcoming school events calendar)
   - *Optional*: Also fetch `tab=timetable&cls={cls}` once (or per sync) to know the baseline lesson whenever an exam/event/cancellation in `changestable` hides the underlying `.TTLesson`.
2. **5-Minute Polling Mechanism**:
   - **Foreground / Active App**: A Kotlin `CoroutineScope` ticker loop (`delay(5 * 60 * 1000L)`) that triggers `repository.refresh(clsId)` every 5 minutes while the app is open, plus pull-to-refresh.
   - **Background**: Android `WorkManager` periodic/chained worker or foreground service (matching app architecture) that fetches the endpoints and compares the parsed `cancellations`, `substitutions`, and `exams` against the cached copy.
3. **Offline Caching Strategy**:
   - Serialize the parsed data model (Schedule Grid for `week=0` and `week=1`, Cancellations list, Substitutions list, Exams list, Events list, `lastUpdated` server timestamp, and `lastSyncedAt` device timestamp) to local storage (`Room` database or JSON file in `context.filesDir` / `DataStore`) keyed by `clsId`.
   - On app launch or class switch, **immediately emit the cached data** from disk so the UI renders instantaneously even in airplane mode, then trigger a background network fetch and update the UI state flow when complete.

---

## 7. Saved Real Samples in `docs/samples/`

All samples below were fetched directly from `https://techni.shahaf.site/`:
- `docs/samples/cls24_changestable.html` — Grade 12 (`יב'- 2`, `cls=24`) current week `changestable`
- `docs/samples/cls24_changestable_week1.html` — Grade 12 (`יב'- 2`, `cls=24`) next week (`week=1`) `changestable`
- `docs/samples/cls24_timetable.html` — Grade 12 (`יב'- 2`, `cls=24`) baseline `timetable`
- `docs/samples/cls24_changes.html` — Grade 12 (`יב'- 2`, `cls=24`) `changes` tab
- `docs/samples/cls24_exams.html` — Grade 12 (`יב'- 2`, `cls=24`) `exams` tab (`לוח מבחנים`)
- `docs/samples/cls24_events.html` — Grade 12 (`יב'- 2`, `cls=24`) `events` tab (`אירועים`)
- `docs/samples/cls24_messages.html` — Grade 12 (`יב'- 2`, `cls=24`) `messages` tab
- `docs/samples/cls1_changestable.html` — Grade 9 (`ט' - 1`, `cls=1`) `changestable`
- `docs/samples/cls8_changestable.html` — Grade 10 (`י' - 1`, `cls=8`) `changestable`
- `docs/samples/cls16_changestable.html` — Grade 11 (`יא'- 1`, `cls=16`) `changestable`
- `docs/samples/classes_mapping.json` — Complete JSON mapping of all `cls` IDs (ט'–יב' and יג'–יד')
- `docs/samples/parsed_cls24_sample.json` — Reference parsed JSON output for `cls=24`
