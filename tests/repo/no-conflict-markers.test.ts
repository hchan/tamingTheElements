import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hasConflictMarkers } from '../../tools/ci/merge-queue-pure';

/** Tracked files that hold conflict markers on purpose (none today; add a path with a reason). */
const ALLOWED = new Set<string>([]);

describe('tracked files carry no merge-conflict markers', () => {
  it('no tracked .md/.ts/.json file has a marker line (7 or more characters)', () => {
    const files = execFileSync('git', ['ls-files', '*.md', '*.ts', '*.json'], { encoding: 'utf8', timeout: 30_000, maxBuffer: 64 * 1024 * 1024 })
      .split('\n')
      .filter((f) => f !== '' && !ALLOWED.has(f));
    expect(files.length, 'scan listed no files').toBeGreaterThan(0);
    const bad = files.filter((f) => {
      try {
        return hasConflictMarkers(readFileSync(f, 'utf8'));
      } catch {
        return false;
      }
    });
    expect(
      bad,
      'Merge-conflict marker lines found. Fix: open each file, resolve the conflict and delete the <<<<<<<, ======= and >>>>>>> lines. Only if the markers are intentional, add the path with a reason to ALLOWED in this test.',
    ).toEqual([]);
  });
});
