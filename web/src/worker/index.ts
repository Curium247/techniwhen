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
import { buildFallbackSeedBundle } from './seedData';

export interface Env {
  ASSETS: Fetcher;
  PUSH_SERVICE_URL?: string;
}

const UPSTREAM_BASE = 'https://techni.shahaf.site/';
const FETCH_HEADERS = {
  'User-Agent': 'TechniWhen/2.0 (Cloudflare Workers PWA; +https://techni.shahaf.site/)',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'he-IL,he;q=0.9,en;q=0.5',
};

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

async function fetchShahafTab(
  tab: string,
  clsId: number,
  week?: number,
): Promise<string> {
  const url = new URL(UPSTREAM_BASE);
  url.searchParams.set('tab', tab);
  url.searchParams.set('cls', String(clsId));
  if (week !== undefined && week !== 0) {
    url.searchParams.set('week', String(week));
  }

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: FETCH_HEADERS,
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Upstream ${tab} returned HTTP ${res.status}`);
  }
  return res.text();
}

async function fetchLiveScheduleBundle(clsId: number): Promise<ScheduleBundle> {
  const [
    changesTableCurrHtml,
    changesTableNextHtml,
    timetableHtml,
    changesHtml,
    examsHtml,
    eventsHtml,
    messagesHtml,
  ] = await Promise.all([
    fetchShahafTab('changestable', clsId),
    fetchShahafTab('changestable', clsId, 1),
    fetchShahafTab('timetable', clsId),
    fetchShahafTab('changes', clsId),
    fetchShahafTab('exams', clsId),
    fetchShahafTab('events', clsId),
    fetchShahafTab('messages', clsId),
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

function getEdgeCache(): Cache {
  return (caches as unknown as { default: Cache }).default;
}

async function handleClassesRequest(
  request: Request,
  ctx: ExecutionContext,
): Promise<Response> {
  const cache = getEdgeCache();
  const cacheKey = new Request(new URL('/api/classes', request.url).toString(), {
    method: 'GET',
  });

  const cached = await cache.match(cacheKey);
  if (cached) {
    return cached;
  }

  let payload: ClassesApiResponse = CLASSES_RESPONSE;
  try {
    const html = await fetchShahafTab('changestable', 24);
    const liveClasses = parseClassOptions(html);
    if (liveClasses.length >= 20) {
      const grades9To12 = liveClasses.filter((c) => !c.isCollege);
      const collegeGrades13To14 = liveClasses.filter((c) => c.isCollege);
      payload = {
        grades9To12,
        collegeGrades13To14,
        all: liveClasses,
      };
    }
  } catch {
    // Fallback cleanly to static mapped classes
    payload = CLASSES_RESPONSE;
  }

  const response = jsonResponse(payload, 200, {
    'Cache-Control': 'public, max-age=3600',
  });
  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

async function handleScheduleRequest(
  request: Request,
  url: URL,
  ctx: ExecutionContext,
): Promise<Response> {
  const clsParam = url.searchParams.get('cls') ?? '24';
  if (!/^\d{1,4}$/.test(clsParam)) {
    return jsonResponse(
      { error: 'Invalid cls parameter. Expected numeric class ID.' },
      400,
      { 'Cache-Control': 'no-store' },
    );
  }
  const clsId = Number.parseInt(clsParam, 10);
  const bypassCache = url.searchParams.get('fresh') === '1';

  const cache = getEdgeCache();
  const canonicalUrl = new URL('/api/schedule', url.origin);
  canonicalUrl.searchParams.set('cls', String(clsId));
  const cacheKey = new Request(canonicalUrl.toString(), { method: 'GET' });

  if (!bypassCache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set('X-Cache-Status', 'HIT');
      return new Response(cached.body, {
        status: cached.status,
        headers,
      });
    }
  }

  try {
    const bundle = await fetchLiveScheduleBundle(clsId);
    const response = jsonResponse(bundle, 200, {
      'Cache-Control': 'public, max-age=300',
      'X-Cache-Status': bypassCache ? 'BYPASS' : 'MISS',
    });
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (err) {
    // Try serving stale cached response if available on bypass failure
    const stale = await cache.match(cacheKey);
    if (stale) {
      const headers = new Headers(stale.headers);
      headers.set('X-Cache-Status', 'STALE-FALLBACK');
      return new Response(stale.body, {
        status: stale.status,
        headers,
      });
    }

    // Final graceful offline fallback seed
    const fallback = buildFallbackSeedBundle(clsId);
    return jsonResponse(fallback, 200, {
      'Cache-Control': 'public, max-age=60',
      'X-Cache-Status': 'SEED-FALLBACK',
      'X-Upstream-Error': err instanceof Error ? err.message : 'Upstream fetch failed',
    });
  }
}

async function handlePushProxyRequest(
  request: Request,
  url: URL,
  env: Env,
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse(
      { ok: false, error: 'Method Not Allowed' },
      405,
      { 'Cache-Control': 'no-store' },
    );
  }

  const baseUrl = env.PUSH_SERVICE_URL?.trim();
  if (!baseUrl) {
    return jsonResponse(
      {
        ok: false,
        offline: true,
        error: 'Python notification service is not connected',
      },
      503,
      { 'Cache-Control': 'no-store' },
    );
  }

  const targetUrl = `${baseUrl.replace(/\/+$/, '')}${url.pathname}${url.search}`;
  const forwardHeaders = new Headers();
  forwardHeaders.set('Accept', 'application/json');
  const contentType = request.headers.get('Content-Type');
  if (contentType) {
    forwardHeaders.set('Content-Type', contentType);
  }

  try {
    const body =
      request.method === 'GET' ? undefined : await request.arrayBuffer();
    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      body,
      signal: AbortSignal.timeout(10000),
    });

    const responseHeaders = new Headers(CORS_HEADERS);
    responseHeaders.set(
      'Content-Type',
      upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
    );
    responseHeaders.set('Cache-Control', 'no-store');

    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return jsonResponse(
      {
        ok: false,
        offline: true,
        error: 'Python notification service is not connected',
      },
      503,
      { 'Cache-Control': 'no-store' },
    );
  }
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname.startsWith('/api/push/')) {
      return handlePushProxyRequest(request, url, env);
    }

    if (url.pathname === '/api/health') {
      return jsonResponse(
        {
          ok: true,
          service: 'techniwhen',
          timestamp: new Date().toISOString(),
        },
        200,
        { 'Cache-Control': 'no-store' },
      );
    }

    if (url.pathname === '/api/classes' && request.method === 'GET') {
      return handleClassesRequest(request, ctx);
    }

    if (url.pathname === '/api/schedule' && request.method === 'GET') {
      return handleScheduleRequest(request, url, ctx);
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'Not Found' }, 404, {
        'Cache-Control': 'no-store',
      });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
