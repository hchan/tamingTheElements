import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { hhmm, readSpent, rerunArgs, TRAILER, visualTouched, writeSpent } from '../../tools/ci/nightly-fix-state';

const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'tte-fix-state-'));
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
