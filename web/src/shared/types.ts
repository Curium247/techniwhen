export type ThemeId =
  | 'notebook'
  | 'watercolor'
  | 'chalkboard'
  | 'blueprint'
  | 'neon'
  | 'oled'
  | 'sunset'
  | 'matcha'
  | 'kraft'
  | 'cyber'
  | 'light'
  | 'dark'
  | 'catppuccin-latte'
  | 'catppuccin-frappe'
  | 'catppuccin-macchiato'
  | 'catppuccin-mocha';

/** Backwards-compatible alias for ThemeId */
export type AppThemeId = ThemeId;

export type UiStyle = 'sketchbook' | 'cozy' | 'minimal';

export type ChangeType =
  | 'none'
  | 'cancellation'
  | 'substitution'
  | 'exam'
  | 'event'
  | 'remote';

export type GradeGroup = 'ט' | 'י' | 'יא' | 'יב' | 'יג' | 'יד';

export interface SchoolClass {
  cls: number;
  grade: GradeGroup;
  classNumber: number;
  rawLabel: string;
  displayName: string;
  isCollege?: boolean;
}

export interface ClassesApiResponse {
  grades9To12: SchoolClass[];
  collegeGrades13To14: SchoolClass[];
  all: SchoolClass[];
}

export interface BellPeriod {
  hour: number;
  startTime: string;
  endTime: string;
}

export interface RawLesson {
  subject: string;
  teacher: string;
  room: string;
  hour: number;
  dayIndex: number;
}

export interface RawChange {
  type: Exclude<ChangeType, 'none'>;
  rawText: string;
  hour: number;
  dayIndex: number;
  subject?: string;
  teacher?: string;
  originalTeacher?: string;
  substituteTeacher?: string;
  room?: string;
  title?: string;
  remoteUrl?: string;
}

export interface DayCell {
  hour: number;
  lessons: RawLesson[];
  changes: RawChange[];
  baselineLessons: RawLesson[];
}

export interface RawDaySchedule {
  dayIndex: number;
  dayName: string;
  dateShort: string;
  dateFull: string;
  isoDate: string;
  holiday: string | null;
  cells: DayCell[];
}

export interface OriginalLessonRef {
  subject: string;
  teacher: string;
  room: string;
}

export interface ScheduleBlock {
  id: string;
  dayIndex: number;
  dateFull: string;
  startHour: number;
  endHour: number;
  startTime: string;
  endTime: string;
  periodCount: number;
  subject: string;
  baseSubject: string;
  unitLevel: string | null;
  teacher: string;
  room: string;
  changeType: ChangeType;
  changeBadgeHe: string | null;
  changeDetails: string | null;
  substituteTeacher?: string | null;
  originalTeacher?: string | null;
  isReplaced: boolean;
  originalLesson?: OriginalLessonRef | null;
  originalLessons?: OriginalLessonRef[];
  remoteUrl?: string | null;
  rawChangeText?: string | null;
}

export interface DaySchedule {
  dayIndex: number;
  dayName: string;
  dateShort: string;
  dateFull: string;
  isoDate: string;
  holiday: string | null;
  blocks: ScheduleBlock[];
  hasCancellations: boolean;
  hasSubstitutions: boolean;
  hasExams: boolean;
  hasEvents: boolean;
  hasAnyChange: boolean;
}

export interface ScheduleChangeItem {
  id: string;
  date: string;
  isoDate: string;
  dayOfWeek: string;
  hour: number;
  endHour?: number;
  startTime: string;
  endTime: string;
  type: 'cancellation' | 'substitution';
  subject: string;
  teacher: string;
  substituteTeacher?: string | null;
  room?: string | null;
  rawText: string;
}

export interface ExamItem {
  id: string;
  date: string;
  isoDate: string;
  dayOfWeek: string;
  title: string;
  subject: string;
  startHour: number;
  endHour: number;
  startTime: string;
  endTime: string;
  classes: string;
  teacherGroup: string | null;
  room: string | null;
  /**
   * Optional exact timetable subject inferred from teacherGroup + class baseline timetable
   * (e.g. "מתמטיקה-5 יח\"ל" or "פיסיקה-5 יח\"ל") since techni.shahaf.site exam titles omit יח"ל.
   */
  inferredSubject?: string | null;
  /**
   * Whether this exam is specific to the user's selected class ('class')
   * or applies broadly across all/multiple classes with no single class restriction ('all_classes').
   */
  examScope?: 'class' | 'all_classes';
  rawText: string;
}

export interface EventItem {
  id: string;
  date: string;
  isoDate: string;
  dayOfWeek: string;
  title: string;
  startHour: number;
  endHour: number;
  startTime: string;
  endTime: string;
  classes: string;
  room: string | null;
  rawText: string;
}

export interface MessageItem {
  id: string;
  title?: string;
  body: string;
  date?: string;
}

export interface ScheduleBundle {
  cls: number;
  className: string;
  lastUpdated: string;
  fetchedAt: string;
  source: 'live' | 'cache' | 'seed';
  bellSchedule: BellPeriod[];
  weeks: {
    current: RawDaySchedule[];
    next: RawDaySchedule[];
  };
  changes: ScheduleChangeItem[];
  exams: ExamItem[];
  events: EventItem[];
  messages: MessageItem[];
}

export interface SubjectFilterConfig {
  /**
   * Selected יח"ל level per normalized base subject (e.g. { "אנגלית": "5", "מתמטיקה": "4" }).
   * Value "all" shows every unit level for that subject.
   */
  unitLevels: Record<string, string>;
  /**
   * When false, removes all "לשון עולים" lessons, changes, and exams.
   */
  includeLashonOlim: boolean;
  /**
   * When false, removes all "פיזיקה / פיסיקה 5 יח"ל" lessons, changes, and exams.
   */
  includePhysics5: boolean;
  /**
   * Normalized base subject names explicitly hidden by the user (e.g. optional tracks/electives).
   */
  hiddenSubjects: string[];
}

export interface DetectedSubjectOption {
  baseSubject: string;
  displayName: string;
  unitLevels: string[];
  hasMultipleUnits: boolean;
  isLashonOlim: boolean;
  isPhysics5: boolean;
  lessonCount: number;
  teachers: string[];
}

export interface DetectedSubjectsSummary {
  multiUnitSubjects: DetectedSubjectOption[];
  otherSubjects: DetectedSubjectOption[];
  hasLashonOlim: boolean;
  hasPhysics5: boolean;
}

export interface UserSettings {
  selectedClsId: number;
  theme: ThemeId;
  uiStyle: UiStyle;
  largeText: boolean;
  combineConsecutive: boolean;
  showZeroHour: boolean;
  showCollegeClasses: boolean;
  notifyChanges: boolean;
  notifyExamsWeek: boolean;
  /** Days before an exam to trigger reminders (e.g. [7, 3, 1, 0]). */
  examReminderDays: number[];
  backgroundSyncEnabled: boolean;
  subjectFilters: SubjectFilterConfig;
}

export type StudyTaskTargetKind = 'exam' | 'subject' | 'general';

export interface StudyTask {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
  targetKind: StudyTaskTargetKind;
  targetKey: string;
  targetLabel: string;
  dueDate?: string;
}

export interface NotificationHistoryItem {
  id: string;
  timestamp: string;
  kind: 'change' | 'exam' | 'test' | 'info';
  title: string;
  body: string;
  read: boolean;
}

export type LiveLessonStatus =
  | 'in_lesson'
  | 'break'
  | 'before_day'
  | 'after_day'
  | 'day_off';

export interface LiveLessonState {
  status: LiveLessonStatus;
  currentBlock: ScheduleBlock | null;
  nextBlock: ScheduleBlock | null;
  progressPercent: number;
  minutesRemaining: number;
  minutesUntilNext: number;
  dayStartTime: string | null;
  dayEndTime: string | null;
  remainingLessonsCount: number;
}

export interface BackgroundSyncRecord {
  timestamp: string;
  status: 'ok' | 'skipped_window' | 'error';
  clsId: number;
  newChangesCount: number;
  newExamsCount: number;
  lastUpdated?: string;
  reason?: string;
  source?: 'periodic' | 'oneshot' | 'manual' | 'visibility' | 'worker-timer' | 'push';
}

export interface PythonNotificationLogEntry {
  id?: number;
  sentAt?: string;
  sent_at?: string;
  kind?: string;
  title: string;
  body: string;
  deliveryMethod?: string;
  delivery_method?: string;
  success?: boolean;
}

export interface PythonPushStatus {
  connected: boolean;
  running: boolean;
  desktopToastEnabled: boolean;
  subscriptionCount: number;
  browserSubscribed: boolean;
  syncedClsId: number | null;
  nextSyncLabel: string | null;
  lastSyncAt: string | null;
  lastStatus: string | null;
  lastError: string | null;
  recentNotifications: PythonNotificationLogEntry[];
}

export interface PythonCheckNowResult {
  ok: boolean;
  offline?: boolean;
  checkedAt?: string;
  clsId?: number;
  newChangesCount?: number;
  newExamsCount?: number;
  webPushSent?: number;
  desktopToastSent?: boolean;
  lastUpdated?: string;
  error?: string;
}

export interface PythonTestNotificationResult {
  ok: boolean;
  offline?: boolean;
  webPushSent?: number;
  webPushFailed?: number;
  desktopToastSent?: boolean;
  message?: string;
  error?: string;
}

export interface PythonDeleteDataResult {
  ok: boolean;
  offline?: boolean;
  deletedSubscriptions?: number;
  deletedState?: number;
  unsubscribedBrowser?: boolean;
  error?: string;
}

export interface BackgroundSyncStatus {
  supported: boolean;
  periodicSupported: boolean;
  periodicRegistered: boolean;
  oneShotSupported: boolean;
  swActive: boolean;
  modeLabelHe: string;
  modeDetailHe: string;
  lastRecord: BackgroundSyncRecord | null;
}

export interface SyncWindowInfo {
  nextSyncDate: Date;
  nextSyncIso: string;
  nextSyncTimeLabel: string;
  msUntilNextSync: number;
  isWithinActiveWindow: boolean;
  windowLabelHe: string;
  statusLabelHe: string;
}

export const DEFAULT_BELL_SCHEDULE: BellPeriod[] = [
  { hour: 0, startTime: '07:25', endTime: '08:10' },
  { hour: 1, startTime: '08:10', endTime: '08:55' },
  { hour: 2, startTime: '08:55', endTime: '09:40' },
  { hour: 3, startTime: '09:55', endTime: '10:40' },
  { hour: 4, startTime: '10:40', endTime: '11:25' },
  { hour: 5, startTime: '11:30', endTime: '12:15' },
  { hour: 6, startTime: '12:15', endTime: '13:00' },
  { hour: 7, startTime: '13:40', endTime: '14:25' },
  { hour: 8, startTime: '14:25', endTime: '15:10' },
  { hour: 9, startTime: '15:15', endTime: '16:00' },
  { hour: 10, startTime: '16:00', endTime: '16:45' },
];

export const DEFAULT_SUBJECT_FILTERS: SubjectFilterConfig = {
  unitLevels: {},
  includeLashonOlim: false,
  includePhysics5: true,
  hiddenSubjects: [],
};

export const DEFAULT_USER_SETTINGS: UserSettings = {
  selectedClsId: 24,
  theme: 'notebook',
  uiStyle: 'sketchbook',
  largeText: false,
  combineConsecutive: true,
  showZeroHour: false,
  showCollegeClasses: false,
  notifyChanges: true,
  notifyExamsWeek: true,
  examReminderDays: [7, 3, 1],
  backgroundSyncEnabled: true,
  subjectFilters: DEFAULT_SUBJECT_FILTERS,
};
