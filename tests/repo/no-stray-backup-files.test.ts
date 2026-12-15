import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// BSD `sed -i` leaves `<file>-E` backups and merges leave `.orig`/`.rej`; none may be tracked.
import { repoRoot as root } from './helpers/repo-root';
const STRAY = /(-E|\.orig|\.rej)$/;

describe('no stray backup files', () => {
  it('has no tracked file ending in -E, .orig or .rej', () => {
    const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', timeout: 60_000 }).split('\n').filter(Boolean);
    expect(tracked.length, 'scan listed no files').toBeGreaterThan(0);
    expect(
      tracked.filter((f) => STRAY.test(f)),
      'Stray backup file is tracked. Fix: git rm it (a -E file is a BSD sed -i backup, .orig/.rej come from a merge) and use sed -i \'\' or a Node script next time.',
    ).toEqual([]);
  });

  it('has no tracked *.tmp file under src', () => {
    const tracked = execFileSync('git', ['ls-files', 'src'], { cwd: root, encoding: 'utf8', timeout: 60_000 }).split('\n').filter(Boolean);
    expect(tracked.length, 'scan listed no files').toBeGreaterThan(0);
    expect(
      tracked.filter((f) => f.endsWith('.tmp')),
      'Tracked *.tmp file under src. Fix: git rm it, and write temp output under the gitignored .scratch/ instead.',
    ).toEqual([]);
  });
});
