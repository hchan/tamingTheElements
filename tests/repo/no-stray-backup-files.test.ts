import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// BSD `sed -i` leaves `<file>-E` backups and merges leave `.orig`/`.rej`; none may be tracked.
import { repoRoot as root } from './helpers/repo-root';
const STRAY = /(-E|\.orig|\.rej)$/;

describe('no stray backup files', () => {
  it('has no tracked file ending in -E, .orig or .rej', () => {
    const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', timeout: 60_000 }).split('\n').filter(Boolean);
    expect(tracked.length, 'scan listed no files').toBeGreaterThan(0);
    expect(tracked.filter((f) => STRAY.test(f))).toEqual([]);
  });

  it('has no tracked *.tmp file under src', () => {
    const tracked = execFileSync('git', ['ls-files', 'src'], { cwd: root, encoding: 'utf8', timeout: 60_000 }).split('\n').filter(Boolean);
    expect(tracked.length, 'scan listed no files').toBeGreaterThan(0);
    expect(tracked.filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});
