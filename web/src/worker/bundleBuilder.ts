import type { ClassesApiResponse, ScheduleBundle } from '../shared/types';
import {
  buildTeacherSubjectMap,
  doesExamMatchClass,
  inferExamSubject,
  isPhysics5OnlyClass,
} from '../shared/scheduleEngine';
import { CLASSES_RESPONSE, findClassById } from './classes';
import {
  attachBaselineLessons,
  parseChangesList,
  parseClassOptions,
  parseEventsList,
  parseExamsList,
  parseMessagesList,
  parseScheduleTable,
} from './parser';

/**
 * Fetches one raw techni.shahaf.site tab (HTML). Implemented by the Cloudflare
 * Worker (server-side fetch) and by the Android app (native, CORS-free fetch).
 */
export type FetchShahafTab = (
  tab: string,
  clsId: number,
  week?: number,
) => Promise<string>;

/**
 * Shared bundle assembly used by both the Cloudflare Worker and the Android APK,
 * so both apply exactly the same parsing + filtering rules.
 */
export async function buildLiveScheduleBundle(
  clsId: number,
  fetchTab: FetchShahafTab,
): Promise<ScheduleBundle> {
  const [
    changesTableCurrHtml,
    changesTableNextHtml,
    timetableHtml,
    changesHtml,
    examsHtml,
    eventsHtml,
    messagesHtml,
  ] = await Promise.all([
    fetchTab('changestable', clsId),
    fetchTab('changestable', clsId, 1),
    fetchTab('timetable', clsId),
    fetchTab('changes', clsId),
    fetchTab('exams', clsId),
    fetchTab('events', clsId),
    fetchTab('messages', clsId),
  ]);

  const currentGrid = parseScheduleTable(changesTableCurrHtml);
  const nextGrid = parseScheduleTable(changesTableNextHtml);
  const baselineGrid = parseScheduleTable(timetableHtml);

  const bellSchedule = currentGrid.bellSchedule;
  const currentWithBaseline = attachBaselineLessons(
    currentGrid.days,
    baselineGrid.days,
  );
  const nextWithBaseline = attachBaselineLessons(
    nextGrid.days,
    baselineGrid.days,
  );

  const parsedClasses = parseClassOptions(changesTableCurrHtml);
  const clsInfo =
    parsedClasses.find((c) => c.cls === clsId) ?? findClassById(clsId);

  const allWeeks = [...currentWithBaseline, ...nextWithBaseline];
  const teacherMap = buildTeacherSubjectMap(allWeeks);
  const physics5Only = isPhysics5OnlyClass(allWeeks);
  const changes = parseChangesList(changesHtml, bellSchedule, allWeeks);
  const exams = parseExamsList(examsHtml, bellSchedule, clsInfo)
    .filter((exam) => doesExamMatchClass(exam, clsInfo, teacherMap))
    .map((exam) => ({
      ...exam,
      inferredSubject: inferExamSubject(
        exam.title,
        exam.teacherGroup,
        teacherMap,
        physics5Only,
      ),
    }));
  const events = parseEventsList(eventsHtml, bellSchedule, clsInfo);
  const messages = parseMessagesList(messagesHtml);

  return {
    cls: clsId,
    className: clsInfo?.displayName ?? `כיתה ${clsId}`,
    lastUpdated: currentGrid.lastUpdated || nextGrid.lastUpdated,
    fetchedAt: new Date().toISOString(),
    source: 'live',
    bellSchedule,
    weeks: {
      current: currentWithBaseline,
      next: nextWithBaseline,
    },
    changes,
    exams,
    events,
    messages,
  };
}

/** Builds the classes catalog from a live changestable page (>= 20 classes), else static. */
export function buildClassesResponseFromHtml(html: string): ClassesApiResponse {
  const liveClasses = parseClassOptions(html);
  if (liveClasses.length >= 20) {
    return {
      grades9To12: liveClasses.filter((c) => !c.isCollege),
      collegeGrades13To14: liveClasses.filter((c) => c.isCollege),
      all: liveClasses,
    };
  }
  return CLASSES_RESPONSE;
}
