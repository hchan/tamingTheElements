import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// BSD `sed -i` leaves `<file>-E` backups and merges leave `.orig`/`.rej`; none may be tracked.
const root = resolve(import.meta.dirname, '../..');
const STRAY = /(-E|\.orig|\.rej)$/;

describe('no stray backup files', () => {
  it('has no tracked file ending in -E, .orig or .rej', () => {
    const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
    expect(tracked.filter((f) => STRAY.test(f))).toEqual([]);
  });
});
