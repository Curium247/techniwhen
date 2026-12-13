import type { CSSProperties } from "react";

const MARKER_COUNT = 10;

/** Normalizes a subject name so every יח"ל level / group of a subject shares one marker color. */
function subjectKey(subject: string): string {
  return subject
    .replace(/[-–]?\s*\d+\s*יח["״']?ל/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/["״'׳]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function subjectMarkerIndex(subject: string): number {
  const key = subjectKey(subject || "");
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % MARKER_COUNT;
}

/** Inline style exposing the subject's marker color as `--subj` for the sketch styles. */
export function subjectStyle(subject: string): CSSProperties {
  return { ["--subj" as string]: `var(--mk-${subjectMarkerIndex(subject)})` } as CSSProperties;
}
