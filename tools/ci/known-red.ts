// Loads tools/ci/known-red.json and matches failing e2e tests against recorded known reds.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** One recorded red e2e test ("ticket"). Matching: same spec basename, test title contains `titleIncludes`. */
export interface KnownRedEntry {
  readonly file: string;
  /** `e2e` (default when absent, so old files parse unchanged) or `unit` (a vitest unit/repo test, `file` is the repo-relative test path). */
  readonly kind?: 'e2e' | 'unit';
  readonly titleIncludes: string;
  readonly tier?: string;
  readonly firstSeen?: string;
  readonly idea?: string;
  readonly status?: string;
}

/** Tolerant parse: accepts `{entries: [...]}` or a bare array, drops malformed rows and entries whose status is `fixed`. */
export function parseKnownRed(v: unknown): KnownRedEntry[] {
  const list: unknown = Array.isArray(v) ? v : (v as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(list)) return [];
  const out: KnownRedEntry[] = [];
  for (const e of list as unknown[]) {
    const r = e as Partial<KnownRedEntry> | null;
    if (!r || typeof r.file !== 'string' || typeof r.titleIncludes !== 'string' || r.titleIncludes === '') continue;
    if (r.status === 'fixed') continue;
    if (r.kind !== undefined && r.kind !== 'e2e' && r.kind !== 'unit') continue;
    out.push(r as KnownRedEntry);
  }
  return out;
}

/** Load tools/ci/known-red.json under `root`; a missing or unreadable file means no entries. */
export function loadKnownRed(root: string): KnownRedEntry[] {
  try {
    return parseKnownRed(JSON.parse(readFileSync(join(root, 'tools/ci/known-red.json'), 'utf8')) as unknown);
  } catch {
    return [];
  }
}

/** Is a failing unit/repo test recorded? Unit entries match the repo-relative path exactly (slashes normalised) and the title by substring; e2e entries never match. */
export function isKnownUnitRed(entries: readonly KnownRedEntry[], file: string, title: string): boolean {
  const norm = (f: string): string => f.replace(/\\/g, '/').replace(/^\.\//, '');
  return entries.some((e) => e.kind === 'unit' && norm(e.file) === norm(file) && title.includes(e.titleIncludes));
}
