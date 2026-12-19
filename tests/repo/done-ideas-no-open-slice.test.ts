import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OPEN_SLICE } from '../../tools/ci/idea-move';

// ideas/README.md and tools/ci/pool-check-next.ts: a bullet `- OPEN slice...` marks an idea as part-done.
// An idea moved to ideas/done with such a bullet was moved too early (twice on 2026-12-17).

function hasOpenSlice(text: string): boolean {
  return text.split('\n').some((l) => OPEN_SLICE.test(l));
}

const DONE_DIR = join(__dirname, '..', '..', 'ideas', 'done');

/** Offenders present on 2026-12-17 (emptied the same day: 37 reopened to in-progress, 3 reworded). This list may only shrink: never add a file; reword or reopen the idea instead. */
const KNOWN_OFFENDERS = new Set<string>([]);

const offenders = readdirSync(DONE_DIR)
  .filter((f) => f.endsWith('.md'))
  .filter((f) => hasOpenSlice(readFileSync(join(DONE_DIR, f), 'utf8')))
  .sort();

describe('ideas/done carry no OPEN slice bullet', () => {
  it('has no new offender beyond the shrink-only allow-list', () => {
    expect(offenders.filter((f) => !KNOWN_OFFENDERS.has(f))).toEqual([]);
  });

  it('allow-list has no stale entry (fixed files must be removed from it)', () => {
    expect([...KNOWN_OFFENDERS].filter((f) => !offenders.includes(f))).toEqual([]);
  });

  it('detects a planted OPEN slice line (self-test)', () => {
    expect(hasOpenSlice('## Progress\n- DONE slice: a\n- OPEN slice B (sim no): b')).toBe(true);
    expect(hasOpenSlice('  * OPEN slice: x')).toBe(true);
    expect(hasOpenSlice('- DONE slice: a\nOPEN slice mentioned in prose')).toBe(false);
  });
});
