import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildLiveScheduleBundle, buildClassesResponseFromHtml } from '../src/worker/bundleBuilder';
import { CLASSES_RESPONSE } from '../src/worker/classes';

const SAMPLES = resolve(__dirname, '../../docs/samples');

function sampleFetcher(tab: string, _cls: number, week?: number): Promise<string> {
  const file = resolve(SAMPLES, `cls24_${tab}${week === 1 ? '_week1' : ''}.html`);
  if (!existsSync(file)) return Promise.reject(new Error(`missing sample ${file}`));
  return Promise.resolve(readFileSync(file, 'utf8'));
}

describe('shared bundle builder (Worker + Android APK)', () => {
  it('builds a full live bundle from the school pages', async () => {
    const bundle = await buildLiveScheduleBundle(24, sampleFetcher);
    expect(bundle.cls).toBe(24);
    expect(bundle.source).toBe('live');
    expect(bundle.weeks.current.length).toBeGreaterThan(0);
    expect(bundle.weeks.next.length).toBeGreaterThan(0);
    expect(bundle.bellSchedule.length).toBeGreaterThan(5);
    expect(bundle.changes.length).toBeGreaterThan(0);
    expect(bundle.exams.length).toBeGreaterThan(0);
  });

  it('propagates upstream failures so callers can fall back', async () => {
    await expect(
      buildLiveScheduleBundle(24, () => Promise.reject(new Error('offline'))),
    ).rejects.toThrow('offline');
  });

  it('parses the class catalog or falls back to the static list', () => {
    const html = readFileSync(resolve(SAMPLES, 'cls24_changestable.html'), 'utf8');
    const live = buildClassesResponseFromHtml(html);
    expect(live.all.length).toBeGreaterThanOrEqual(20);
    const fallback = buildClassesResponseFromHtml('<html></html>');
    expect(fallback.all.map((c) => c.cls).sort()).toEqual(CLASSES_RESPONSE.all.map((c) => c.cls).sort());
  });
});
