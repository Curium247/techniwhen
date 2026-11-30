# TechniWhen v2 — Subjects, יח"ל Levels, Tracks & Change-Matching Catalog

> **Data Source**: Live scan of **all 23 classes** (`ט'-1` through `יב'-6`, grades 9–12) from `https://techni.shahaf.site/` (`tab=timetable`, `tab=changestable`, `tab=changestable&week=1`, `tab=exams`, `tab=changes`) executed on **2026-11-27**, cross-referenced with saved Nov 18, 2026 samples in `docs/samples/`.
> **Machine-Readable Dataset**: [`docs/samples/all_subjects.json`](samples/all_subjects.json) (**70** unique timetable subjects, **273** unique exam entries, **58** unique exam titles, **421** parallel-lesson cells).

---

## 1. Critical Discoveries for `scheduleEngine` & UI Filters

1. **Physics Spelling Discrepancy (`פיסיקה` vs `פיזיקה`)**:
   - **Timetables (`.TTLesson`) & Cancellations (`.TableFreeChange`)** ALWAYS spell Physics with **Samekh (`ס`)**:
     - `פיסיקה`
     - `פיסיקה - בגרות 1 יח"ל`
     - `פיסיקה-5 יח"ל`
   - **Exams (`tab=exams` & `.TableExamChange`)** ALWAYS spell Physics with **Zayin (`ז`)**:
     - `מבחן בפיזיקה שכבה ט`
     - `מבחן בפיזיקה שכבה י`
     - `מבחן בפיזיקה שכבה יא`
     - `מבחן בפיזיקה שכבה יב`
   - **Required Rule**: Normalize / match `/פי[סז]יקה/` across both lessons and exams! Never match only `פיזיקה`.

2. **Exact `יח"ל` Delimiter Variations**:
   - Standard hyphen without spaces: `מתמטיקה-3 יח"ל`, `מתמטיקה-4 יח"ל`, `מתמטיקה-5 יח"ל`, `אנגלית-3 יח"ל`, `אנגלית-4 יח"ל`, `אנגלית-5 יח"ל`, `פיסיקה-5 יח"ל`.
   - Spaced hyphen with extra label: `פיסיקה - בגרות 1 יח"ל` (grade `י'` classes `י'-2`..`י'-6`).
   - Quotes are ASCII double quotes `"` after HTML unescaping (`&quot;` -> `"`), though parsers should defensively accept `["״']?` and optional whitespace around `-`:
     ```ts
     const YACHIL_REGEX = /(\d)\s*יח["״']?ל/;
     ```

3. **Exact `לשון עולים` Strings (Timetable vs Exams)**:
   - **Timetable (`.TTLesson`)**: Always exact string **`לשון עולים`** (present in **22 of 23** classes — every class except `יב'-6` / `cls=45`).
   - **Exams (`tab=exams` & `.TableExamChange`)**: Word order varies! Real observed strings:
     - `מבחן בלשון עולים י"ב` (`cls=24`, `tab=exams`)
     - `מבחן מתכונת לשון עולים יב` (`cls=24`, `tab=exams`)
     - `מבחן בלשון שכבה י' עולים` (`cls=8`, `.TableExamChange` — note `עולים` appears *after* `שכבה י'`, not adjacent to `לשון`!)
   - **Required Rule**: Match `לשון עולים` in timetables by exact/substring `לשון עולים`, and in exams/changes by `/עולים/` (or `/לשון.*עולים|עולים.*לשון/`).

4. **Exams Do NOT Include `יח"ל` in Their Titles — Use Teacher-to-Subject Mapping!**:
   - **0 out of 273** live exams contain `יח"ל` or `יחל` in the exam title!
   - Instead, `tab=exams` emits **one `<li>` per teacher group** (e.g., 6 entries for `22.12.2026, מבחן במתמטיקה שכבה יב`, each with `בקבוצה של {teacher}`):
     - In `cls=24 (יב'-2)` baseline `timetable`:
       - `שגב הילה` → `מתמטיקה-5 יח"ל`
       - `משה יעל` → `מתמטיקה-4 יח"ל`
       - `הדר תמר`, `אורן יעל`, `אורן נדב`, `שלום תמר` → `מתמטיקה-3 יח"ל`
       - `כהן תום` → `אנגלית-5 יח"ל`
       - `פלג הילה` → `אנגלית-4 יח"ל`
       - `תמיר טל` → `פיסיקה-5 יח"ל`
       - `כפיר גיא` → `לשון עולים`
   - **Required Rule**: Build a per-class `teacher -> Set<subject>` index from the class's `timetable` (plus `changestable` lessons). When filtering an `ExamItem` (or `.TableExamChange`) that has `teacherGroup`:
     1. Look up `teacherGroup` in the class's teacher map for matching base subject (`מתמטיקה` / `אנגלית` / `פיסיקה` / `לשון`).
     2. If the teacher uniquely maps to a level (e.g. `מתמטיקה-5 יח"ל` or `פיסיקה-5 יח"ל`), apply the user's `יח"ל` / `פיזיקה 5 יח"ל` filter to that exam!
     3. For `פיזיקה` exams in grades `יא'` and `יב'` (where `פיסיקה-5 יח"ל` is the **only** physics subject in the class), hiding `פיזיקה 5 יח"ל` hides all `מבחן בפיזיקה` items for that class even without a teacher match.

---

## 2. Complete Catalog of All `יח"ל` Subjects & Grade Availability

| Exact Timetable Subject String | Normalized Base | Level (`יח"ל`) | Grades | Classes (`cls` count) | Teachers Observed |
|---|---|---:|---|---:|---|
| `מתמטיקה-3 יח"ל` | `מתמטיקה` | 3 | `י'`, `יא'`, `יב'` | 18 (all `י'`–`יב'`) | שגב הילה, הדר תמר, משה יעל, אורן יעל, אורן נדב, שלום תמר, אברהם מאיה |
| `מתמטיקה-4 יח"ל` | `מתמטיקה` | 4 | `י'`, `יא'`, `יב'` | 15 (`י'-2..6`, `יא'-2..6`, `יב'-2..6`) | הדר תמר, משה יעל, אורן נדב, אברהם מאיה |
| `מתמטיקה-5 יח"ל` | `מתמטיקה` | 5 | `י'`, `יא'`, `יב'` | 15 (`י'-2..6`, `יא'-2..6`, `יב'-2..6`) | שגב הילה, כהן עדי |
| `מתמטיקה` *(no level)* | `מתמטיקה` | — | `ט'` only | 5 (`ט'-1..5`) | אורן יעל, יצחק אופיר, שלום תמר, אברהם מאיה |
| `אנגלית-3 יח"ל` | `אנגלית` | 3 | `יא'`, `יב'` | 2 (`יא'-1`, `יב'-1` only) | אלון הילה, כהן אורי |
| `אנגלית-4 יח"ל` | `אנגלית` | 4 | `יא'`, `יב'` | 12 (all `יא'`–`יב'`) | כהן תום, כפיר עדי, ניר עמית, שלום שירה, פלג הילה |
| `אנגלית-5 יח"ל` | `אנגלית` | 5 | `יא'`, `יב'` | 10 (`יא'-2..6`, `יב'-2..6`) | כהן תום, ניר עמית, כהן אורי, פלג הילה |
| `אנגלית` *(no level)* | `אנגלית` | — | `ט'`, `י'` | 11 (all `ט'`–`י'`) | כהן תום, כפיר עדי, אלון הילה, ניר עמית, כהן אורי, שלום שירה |
| `פיסיקה-5 יח"ל` | `פיסיקה` / `פיזיקה` | 5 | `י'`, `יא'`, `יב'` | 14 (`י'-2..6`, `יא'-2..6`, `יב'-2..4, 6`) | כהן עדי, תמיר טל |
| `פיסיקה - בגרות 1 יח"ל` | `פיסיקה` / `פיזיקה` | 1 | `י'` only | 5 (`י'-2..6`) | כהן עדי, תמיר טל, יצחק אופיר |
| `פיסיקה` *(no level)* | `פיסיקה` / `פיזיקה` | — | `ט'`, `י'-1` | 6 (`ט'-1..5`, `י'-1`) | תמיר טל, יצחק אופיר |

### Per-Class Matrix of Key Tracks (`יח"ל`, `פיסיקה`, `לשון עולים`)

| Class (`cls`) | `מתמטיקה` Levels | `אנגלית` Levels | `פיסיקה` Tracks | `לשון עולים`? |
|---|---|---|---|---|
| `ט'-1..5` (`1,2,3,4,37`) | `מתמטיקה` | `אנגלית` | `פיסיקה` | Yes (all 5) |
| `י'-1` (`8`) | `3 יח"ל` | `אנגלית` | `פיסיקה` | Yes |
| `י'-2..6` (`9,10,11,12,39`) | `3 / 4 / 5 יח"ל` | `אנגלית` | `פיסיקה - בגרות 1 יח"ל` + `פיסיקה-5 יח"ל` | Yes (all 5) |
| `יא'-1` (`16`) | `3 יח"ל` | `3 / 4 יח"ל` | *(none)* | Yes |
| `יא'-2..6` (`17,18,19,20,44`) | `3 / 4 / 5 יח"ל` | `4 / 5 יח"ל` | `פיסיקה-5 יח"ל` | Yes (all 5) |
| `יב'-1` (`23`) | `3 יח"ל` | `3 / 4 יח"ל` | *(none)* | Yes |
| `יב'-2..4` (`24,25,26`) | `3 / 4 / 5 יח"ל` | `4 / 5 יח"ל` | `פיסיקה-5 יח"ל` | Yes (all 3) |
| `יב'-5` (`27`) | `3 / 4 / 5 יח"ל` | `4 / 5 יח"ל` | *(none)* | Yes |
| `יב'-6` (`45`) | `3 / 4 / 5 יח"ל` | `4 / 5 יח"ל` | `פיסיקה-5 יח"ל` | **No** |

---

## 3. Optional Tracks, Engineering Majors (`מגמות`) & Split Groups (`הקבצות`)

### A. Optional / Elective Tracks Appearing Across Classes
- **`לשון עולים`** — Present in 22/23 classes; often scheduled simultaneously in the same timetable cell as another subject (e.g., `לשון עולים || מתמטיקה-5 יח"ל` 10× in `יא'`, `לשון עולים || מעבדת רחפנים` 2× in `י'`), or in hours where non-Olim students have a free period. **Should default to OFF (or easy toggle in Settings) when the student is not in `לשון עולים`.**
- **`פיסיקה-5 יח"ל`** — Present in 14 classes (`י'-2..6`, `יא'-2..6`, `יב'-2..4, 6`). In grade `י'`, runs in parallel with `פיסיקה - בגרות 1 יח"ל` (15 parallel cells). In `יא'`–`יב'`, runs as a standalone elective block (students not taking 5-unit Physics are free during those hours!).
- **Split-group rooms (`הקבצה`)**: Class `-1` in every grade (`ט'-1`, `י'-1`, `יא'-1`, `יב'-1`) splits core humanities (`לשון`, `תנ"ך`, `היסטוריה`, `אזרחות`, `ספרות`) into 2 teachers in parallel (e.g. home room `79 ט-1` vs `84 הקבצה ט1`). Labs and `חינוך גופני` also split into 2–5 parallel instructor groups within the same subject name.

### B. Class-Level Engineering Majors (`מגמות` — Grades `י'`–`יב'`)
Each grade `י'`–`יב'` is divided into 3 two-class engineering majors (a student's class already determines their major):
- **Classes `-1` & `-2` — אווירונאוטיקה, מכונות ורובוטיקה (`cls=8,9,16,17,23,24`)**:
  - `י'`: `אוירו' וחלל`, `לוגיקה ספרתית`, `מבוא למערכות מבוקרות`, `מבוא לתכן הנדסי`, `מעבדת רחפנים`, `מעבדת תכן מערכות הנדסיות (שרטוט)`, `מערכות רובוטיות (פרויקטון)`
  - `יא'`: `לוגיקה ספרתית`, `מבוא למערכות מבוקרות`, `מכלולים ומערכות מטוס`, `מעבדת מערכות רובוטיות (פרויקטון)`, `מעבדת תכן מערכות הנדסיות (שרטוט)`, `מערכות רובוטיות`, `תכן מערכות הנדסיות`, `תרמודינמיקה ומנועי סילון`
  - `יב'`: `אוירו' וחלל`, `מבוא לתכן הנדסי בתעופה (פרויקטים)`, `מעבדה באוירו' (רחפנים)`, `מעבדת רובוטיקה ובקרים`, `רובוטיקה ובקרים`, `תרמודינמיקה ומנועי סילון`
- **Classes `-3` & `-4` — אלקטרוניקה ומחשבים (`cls=10,11,18,19,25,26`)**:
  - `י'`: `מבוא להנדסת אלקטרוניקה`, `מעבדה במבוא להנדסת אלקטרוניקה`, `מעבדה במערכות ספרתיות`, `מעבדה מערכ' משו' מחשב`, `מערכות משובצות מחשב`, `מערכות ספרתיות`
  - `יא'`: `יסודות התכנות`, `מבוא להנדסת אלקטרוניקה`, `מעבדה ביסודות התכנות`, `מעבדה במבוא להנדסת אלקטרוניקה`, `רחפנים ומיני מלטים`
  - `יב'`: `מיקרו מעבדים`, `מעבדה במערכות תקשורת`, `מעבדה בפרויקטון`, `רחפנים ומיני מלטים`, `תקשורת מערכות אלק'`
- **Classes `-5` & `-6` — חשמל ובקרה (`cls=12,39,20,44,27,45`)**:
  - `י'`: `יישומים במערכות חשמל`, `מעבדה יישומים במערכות חשמל`, `מעבדת תכנות בקרים ומיקרו בקרים`, `תורת חשמל`, `תכנות בקרים ומיקרו בקרים`
  - `יא'`: `מעבדת ישומים ומערכות חשמל`, `מערכות ספרתיות`, `תורת החשמל`
  - `יב'`: `המרת אנרגיה`, `מעבדה בבקרים ומערכות ממוחשבות`, `מעבדה בהמרת אנרגיה`, `מעבדה בפרויקטון`, `מתקני חשמל`

### C. All 70 Unique Timetable Subjects (Full Reference)
Core & general subjects across grades `ט'`–`יב'`:
- **All 4 grades (`ט'`–`יב'`)**: `אזרחות`, `היסטוריה`, `חינוך`, `חינוך גופני`, `לשון`, `לשון עולים`, `ספרות`, `תנ"ך`
- **Grade `ט'` only**: `אוריינות מחשב ומידע`, `חיל האוויר-שעת מק"ס`, `חינוך פיננסי`, `חינוך תעבורתי`, `חשמל+אלק'`, `מכונות רובוטיקה`, `מתמטיקה`, `עמ"י`
- **Grades `ט'`–`י'`**: `אנגלית`, `כישורי חיים`, `ערבית`, `פיסיקה`
- **Grades `י'`–`יב'`**: `חינוך - כישורי חיים`
- **Grade `יב'` only**: `יסודות המשפט`
- *(Plus all 8 `יח"ל` subjects in §2 and all 39 engineering/lab subjects in §3B = **70 unique subjects** total; full teacher/room/class list in `docs/samples/all_subjects.json`.)*

---

## 4. Exact In-Place Replacement Mechanics (`.TTChange` vs Baseline `.TTLesson`)

By comparing `tab=changestable` directly against `tab=timetable` across **all 23 classes** (live Nov 27 scan: 162 change divs) AND the saved Nov 18 samples (`cls24_changestable.html`, `cls24_changestable_week1.html`, `cls1/8/16_changestable.html`), here is the **exact server behavior** and **exact client/worker matching algorithm** to prevent orphan duplicates:

### 4.1 `TableFreeChange` (`ביטול` — Lesson Cancellation)
- **HTML**: `<div class="TTChange TableFreeChange">ביטול אנגלית-4 יח&quot;ל, פלג הילה</div>`
- **Regex**: `/^ביטול\s+(.+?),\s*(.+)$/` → `subject`, `teacher`.
- **What `techni.shahaf.site` renders in `changestable`**:
  - The server **already deletes** the cancelled `(subject, teacher)` `.TTLesson` from the cell, while leaving any *unaffected* parallel `.TTLesson`s in the same cell!
  - **Real Example 1 (`cls=24 d=3 h=2`, Nov 18)**:
    - Baseline `timetable`: `[אנגלית-4 יח"ל (פלג הילה), אנגלית-5 יח"ל (כהן תום)]`
    - `changestable` cell: `TTChange: ביטול אנגלית-4 יח"ל, פלג הילה` + `TTLesson: אנגלית-5 יח"ל (כהן תום)`
  - **Real Example 2 (`cls=24 d=0 h=5`, Nov 18)**:
    - Baseline `timetable`: 6 math groups (`4 יח"ל`, `5 יח"ל`, and four `3 יח"ל` teachers)
    - `changestable` cell: 2 `TableFreeChange` (`ביטול מתמטיקה-3 יח"ל, שלום תמר` and `אורן נדב`) + 4 remaining `.TTLesson`s.
  - **Real Example 3 (`cls=1 d=4 h=1`, Nov 27)**:
    - Baseline `timetable`: `[תנ"ך (שגב דנה), תנ"ך (יצחק יואב)]`
    - `changestable` cell: `TTChange: ביטול תנ"ך, שגב דנה` (and in Nov 18 `cls1_changestable`, `יצחק יואב` remained as a `.TTLesson`).
- **In-Place Replacement & Filtering Rule**:
  - Match against any `.TTLesson` in the same `(day, hour)` by `(normalizeSubject(subject), normalizeName(teacher))` (fallback: `teacher` alone if only one lesson for that teacher) and **replace in-place** so zero duplicates can ever appear if baseline lessons are merged in.
  - Apply the user's subject/level filters (`מתמטיקה`, `אנגלית`, `פיסיקה-5 יח"ל`, `לשון עולים`) to `TableFreeChange.subject`! That way a 5-unit Math student does NOT see `ביטול מתמטיקה-3 יח"ל`.

### 4.2 `TableFillChange` (`החלפת מורה` / `מילוי מקום` — Teacher Substitution)
- **HTML**: `<div class="TTChange TableFillChange">פלג הילה &lt;- כהן תום 56 יב 4 </div>`
- **Parsed Format**: `{originalTeacher} <- {substituteTeacher} [optionalRoom]`
  - Note: Sometimes NO room is present: `תמיר דנה <- עוז יעל`, `ניר שירה <- יצחק עומר`, `עוז יעל <- תמיר יעל`.
- **CRITICAL: `TableFillChange` does NOT contain the subject name!**
  - The server **deletes** `originalTeacher`'s `.TTLesson` from `changestable`, leaving other parallel `.TTLesson`s intact.
  - **Real Example 1 (`cls=24 d=2 h=4`, Nov 18)**:
    - `changestable`: `TTChange: פלג הילה <- כהן תום 56 יב 4` + `TTLesson: אנגלית-5 יח"ל (כהן תום, 56 יב 4)`
    - Baseline `timetable`: `[אנגלית-5 יח"ל (כהן תום), אנגלית-4 יח"ל (פלג הילה)]`
    - Look up `originalTeacher = "פלג הילה"` at `(d=2, h=4)` in `timetable` → recovers **`subject = אנגלית-4 יח"ל`**!
  - **Real Example 2 (`cls=8 d=0 h=3`, Nov 27)**:
    - `changestable`: `TTChange: תמיר עדי <- הראל גיא 68 י-1` + `TTLesson: אזרחות (הראל גיא, 68 י-1)`
    - Baseline `timetable`: `[אזרחות (הראל גיא), אזרחות (תמיר עדי)]`
    - Look up `originalTeacher = "תמיר עדי"` at `(d=0, h=3)` → recovers **`subject = אזרחות`**!
  - **Real Example 3 (`cls=2 d=1 h=4`, Nov 27)**:
    - `changestable`: `TTChange: אברהם מאיה <- אביב עמית 76 ט-2` (`TTLesson: []`)
    - Baseline `timetable`: `[מתמטיקה (אברהם מאיה, 76 ט-2)]` → recovers **`subject = מתמטיקה`**!
- **In-Place Replacement & Enrichment Rule**:
  1. **Always fetch `tab=timetable&cls={cls}` alongside `changestable`** in the Worker!
  2. For every `TableFillChange`, match `originalTeacher` against the baseline `timetable` cell at `(day, hour)` (fallback: class-wide teacher map if absent from that exact hour) to populate `subject` (and original `room` if no new room was given).
  3. Replace ONLY `originalTeacher`'s baseline `.TTLesson` in-place — **never** delete `substituteTeacher`'s own separate `.TTLesson` (because a substitute teacher often merges two groups in the same hour, e.g. `כהן תום` teaching both `5 יח"ל` and substituting `4 יח"ל`).
  4. Apply `יח"ל` / subject filters using the recovered `subject`! (Also applies to `tab=changes` flat list items, which likewise omit `subject` and only list `originalTeacher`!)

### 4.3 `TableExamChange` (`מבחן` — In-Grid Exam)
- **HTML**:
  - With room: `<div class="TTChange TableExamChange">מבחן ברובוטיקה ובקרים יב1+ יב2, 52 הקבצה יב-1<br/>לקבוצה של משה תמר</div>`
  - Without room: `<div class="TTChange TableExamChange">מבחן ברובוטיקה שכבה ט&#39;<br/>לקבוצה של אברהם דניאל</div>`
- **Parsing**:
  - Split on `<br/>` into `line1` and optional `line2` (`/^לקבוצה של\s+(.+)$/` → `teacherGroup`).
  - Split `line1` on the **last `, `** only if `, ` is present → `examTitle`, optional `room`.
- **Coexistence & Edge Cases Observed**:
  - **Case A (Whole-cell replacement — 76/76 live Nov 27 cells)**: Server removes all `.TTLesson`s from the cell, leaving only `TableExamChange` div(s).
  - **Case B (Partial teacher-group replacement — `cls=24 week1 d=1 h=1,2`)**: `TableExamChange` (`לקבוצה של משה תמר`) replaces `משה תמר`'s `.TTLesson`, while `שלום נועה` and `פלג תמר` remain as `.TTLesson`s.
  - **Case C (Server leaves BOTH `.TTLesson` AND `TableExamChange` for the SAME teacher — `cls=24 week1 d=1 h=5`!)**:
    - `changestable` renders BOTH:
      - `TableExamChange: מבחן DR1 פרויקטים, 05 מע' פנאו' ואטומציה | לקבוצה של משה תמר`
      - `TTLesson: אוירו' וחלל (40 יב-2) | משה תמר`
  - **Case D (Exam scheduled over an unrelated baseline lesson — `cls=1 d=0 h=3,4`, Nov 18)**:
    - `changestable` renders `TableExamChange: מבחן בתנך שכבה ט' | לקבוצה של שגב דנה` alongside `TTLesson: לשון (ברוש תמר, פלג טל)`.
- **In-Place Replacement Rule**:
  1. Remove any `.TTLesson` in the same `(day, hour)` whose `teacher` matches `exam.teacherGroup` (eliminates **Case C** duplicates cleanly!).
  2. If the cell contains a `.TTLesson` whose normalized base subject matches the exam's subject (e.g. `מתמטיקה`, `אנגלית`, `פיסיקה`/`פיזיקה`, `לשון`, `רובוטיקה`), replace it in-place rather than showing both a regular lesson and an exam for the same subject.
  3. Filter `TableExamChange` by `לשון עולים`, `פיזיקה 5 יח"ל`, and `יח"ל` using both the exam title AND the class's `(teacherGroup -> subject)` map from `timetable`.
  4. When merging consecutive identical blocks (e.g. hours `1` + `2` both have `מבחן בפיזיקה שכבה יב | לקבוצה של תמיר טל`), merge by `(type, title, teacher, room)` into a single `08:10–09:40` block!

### 4.4 `TableEventChange` (`אירוע` — In-Grid School Event)
- **HTML**: `<div class="TTChange TableEventChange">הרצאה פצועי צהל- שכבת ט+י</div>`
- **Server behavior**: In **100%** of observed cells (77/77 live cells + all Nov 18 cells), the server removes all `.TTLesson`s in that cell.
- **In-Place Replacement Rule**: An event replaces all baseline `.TTLesson`s in that cell (never show baseline `.TTLesson` cards underneath an event block). Consecutive hours of the same event merge cleanly (e.g. hours `5` + `6` → `11:30–13:00`).

---

## 5. Exam Title Patterns (`tab=exams`)

Across all 23 classes, all 58 unique exam bold titles follow these patterns:
- `מבחן ב{subject} שכבה {grade}` (e.g., `מבחן במתמטיקה שכבה יב`, `מבחן באנגלית שכבה י'`, `מבחן בפיזיקה שכבה יא`, `מבחן בלשון שכבה ט'`, `מבחן בהסטוריה שכבה יב` — note `הסטוריה` without `י` in exams vs `היסטוריה` in timetable!)
- `מבחן ב{subject} (מתכונת) שכבת {grade}` (e.g., `מבחן באנגלית (מתכונת) שכבת י"א`)
- `מבחן בלשון עולים י"ב` / `מבחן מתכונת לשון עולים יב` / `מבחן בלשון שכבה י' עולים`
- `מבחן ב{majorSubject} {classRange}` (e.g., `מבחן בתרמודינמיקה יב1+ יב2`, `מבחן באוירודינמיקה יב1+יב2`, `מבחן ברחפנים יא3+יא4`, `מבחן בתקשורת מע' אלק' יב3+יב4`)
- `מבחן {specialTitle}` without `ב` prefix (e.g., `מבחן DR1 פרויקטים`, `מבחן מבוא לתכן הנדסי י1 + י2`, `מבחן תרמודינמיקה יב1+ יב2 כולל תוספת זמן`)
- `... התאמות` suffix for accommodations room (e.g., `מבחן באזרחות שכבה י התאמות, 26 מעבדת מחשבים`).

> **Spelling normalization cheat sheet (Timetable ↔ Exams)**:
> - `פיסיקה` ↔ `פיזיקה`
> - `היסטוריה` ↔ `הסטוריה`
> - `תנ"ך` ↔ `תנך`
> - `אוירו' וחלל` ↔ `אוירודינמיקה`
> - `מערכות` ↔ `מע'`
