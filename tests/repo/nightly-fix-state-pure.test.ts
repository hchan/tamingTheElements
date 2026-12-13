import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { acquireLock, releaseLock, hhmm, lockPath, readSpent, rerunArgs, TRAILER, visualTouched, writeSpent } from '../../tools/ci/nightly-fix-state';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(scratchRoot(), 'tte-fix-state-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('nightly-fix-state pure helpers', () => {
  it('visualTouched keeps images, css and snapshot dirs only', () => {
    const files = ['a.png', 'b.JPG', 'c.jpeg', 'd.webp', 'e.gif', 'main.css', 'x.ts', 'tests/e2e/a.spec.ts-snapshots/f.txt', 'note.md'];
    expect(visualTouched(files)).toEqual(['a.png', 'main.css', 'tests/e2e/a.spec.ts-snapshots/f.txt', 'c.jpeg', 'd.webp', 'e.gif'].sort((x, y) => files.indexOf(x) - files.indexOf(y)));
  });

  it('hhmm zero-pads hours and minutes', () => {
    expect(hhmm(new Date(2026, 0, 2, 3, 4))).toBe('03:04');
    expect(hhmm(new Date(2026, 0, 2, 23, 59))).toBe('23:59');
  });

  it('rerunArgs targets the PC route with a spec path, bare names get tests/e2e/', () => {
    expect(rerunArgs('foo.spec.ts').slice(-2)).toEqual(['--', 'tests/e2e/foo.spec.ts']);
    expect(rerunArgs('tests/e2e/sub/bar.spec.ts')).toContain('--pc');
    expect(rerunArgs('tests/e2e/sub/bar.spec.ts').at(-1)).toBe('tests/e2e/sub/bar.spec.ts');
  });

  it('TRAILER is the Sonnet co-author line', () => {
    expect(TRAILER.startsWith('Co-Authored-By: Claude Sonnet')).toBe(true);
    expect(TRAILER.endsWith('>')).toBe(true);
  });

  it('writeSpent then readSpent round-trips for today and resets for an older date', () => {
    const d = tmp();
    writeSpent(d, '2026-11-27', 3);
    expect(readSpent(d, '2026-11-27')).toEqual({ rounds: 3 });
    expect(readSpent(d, '2026-11-28')).toEqual({ rounds: 0 });
    expect(readFileSync(join(d, 'nightly-fix-spend.json'), 'utf8')).toBe('{"date":"2026-11-27","rounds":3}\n');
  });

  it('readSpent fails closed on a future date, bad shape or bad JSON', () => {
    const d = tmp();
    writeSpent(d, '2026-11-30', 1);
    expect(readSpent(d, '2026-11-27').failClosed).toContain('later than today');
    writeFileSync(join(d, 'nightly-fix-spend.json'), '{"date":"x","rounds":1}');
    expect(readSpent(d, '2026-11-27').failClosed).toContain('wrong shape');
    writeFileSync(join(d, 'nightly-fix-spend.json'), 'nope');
    expect(readSpent(d, '2026-11-27').failClosed).toContain('unreadable');
  });
});

describe('nightly lock holds the pid and a dead one is taken over', () => {
  const deps = (dir: string, now: Date): Parameters<typeof acquireLock>[0] => ({ statusDir: dir, now: () => now }) as unknown as Parameters<typeof acquireLock>[0];
  it('releaseLock keeps a mirror that names another pid, removes its own', () => {
    const dir = tmp();
    const now = new Date(2026, 10, 30, 3, 0, 0);
    expect(acquireLock(deps(dir, now))).toBe(true);
    writeFileSync(lockPath(dir), '2026-11-30T03:00:00.000Z\npid 999999\n');
    releaseLock(deps(dir, now));
    expect(readFileSync(lockPath(dir), 'utf8')).toContain('pid 999999');
    writeFileSync(lockPath(dir), `2026-11-30T03:00:00.000Z\npid ${String(process.pid)}\n`);
    releaseLock(deps(dir, now));
    expect(existsSync(lockPath(dir))).toBe(false);
  });
  it('acquireLock writes the pid; a second acquire while that pid lives is refused', () => {
    const dir = tmp();
    const now = new Date(2026, 10, 30, 3, 0, 0);
    expect(acquireLock(deps(dir, now))).toBe(true);
    expect(readFileSync(lockPath(dir), 'utf8')).toContain(`pid ${String(process.pid)}`);
    expect(acquireLock(deps(dir, new Date(2026, 10, 30, 3, 5, 0)))).toBe(false);
  });
  it('a lock whose pid is gone is taken over at once', () => {
    const dir = tmp();
    mkdirSync(dir, { recursive: true });
    writeFileSync(lockPath(dir), `2026-11-30T02:00:00.000Z\npid ${String(2 ** 22 + 54321)}\n`);
    expect(acquireLock(deps(dir, new Date()))).toBe(true);
    expect(existsSync(lockPath(dir))).toBe(true);
    expect(readFileSync(lockPath(dir), 'utf8')).toContain(`pid ${String(process.pid)}`);
  });
});
