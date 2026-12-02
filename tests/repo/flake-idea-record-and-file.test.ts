// recordAndFile (tools/ci/flake-idea.ts): the CLI glue that reads/writes flake-nights.json and files ideas.
// Fixtures live under the worktree .scratch/ (root parameter), never the real ideas/ or tools/ci.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NIGHTS_KEPT, NIGHTS_PATH, recordAndFile, slugOf, writeFileAtomic } from '../../tools/ci/flake-idea';
import type { Nights } from '../../tools/ci/flake-idea';

const SPEC = 'tests/e2e/foo.spec.ts';
const stat = (passes: number, runs = 10) => [{ spec: SPEC, runs, passes, p90Ms: 1 }];
const IDEA = `ideas/brainstorm/flaky-${slugOf(SPEC)}.md`;

let root = '';
let n = 0;
beforeEach(() => {
  n += 1;
  root = resolve(process.cwd(), '.scratch/flake-idea-record-and-file-test/fixtures', `case-${String(n)}`);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(resolve(root, 'tools/ci'), { recursive: true });
});

const readNights = (): Nights => JSON.parse(readFileSync(resolve(root, NIGHTS_PATH), 'utf8')) as Nights;
const seed = (nights: Nights) => {
  writeFileSync(resolve(root, NIGHTS_PATH), JSON.stringify(nights));
};
const twoBad: Nights = {
  [SPEC]: [
    { date: '2026-11-29', runs: 10, passes: 5 },
    { date: '2026-11-30', runs: 10, passes: 5 },
  ],
};

describe('recordAndFile', () => {
  it('creates the history file and records a night keyed by the date part of now', () => {
    expect(recordAndFile(stat(10), '2026-12-01T02:00:00Z', root)).toEqual([]);
    expect(readNights()).toEqual({ [SPEC]: [{ date: '2026-12-01', runs: 10, passes: 10 }] });
  });

  it('sums a second call on the same date into one night', () => {
    recordAndFile(stat(5), '2026-12-01T02:00:00Z', root);
    recordAndFile(stat(7), '2026-12-01T05:00:00Z', root);
    expect(readNights()[SPEC]).toEqual([{ date: '2026-12-01', runs: 20, passes: 12 }]);
  });

  it('keeps only the newest NIGHTS_KEPT nights, in order', () => {
    const old = Array.from({ length: NIGHTS_KEPT }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, runs: 10, passes: 10 }));
    seed({ [SPEC]: old });
    recordAndFile(stat(10), '2026-12-01T02:00:00Z', root);
    const list = readNights()[SPEC] ?? [];
    expect(list).toHaveLength(NIGHTS_KEPT);
    expect(list[0]?.date).toBe('2026-11-02');
    expect(list[NIGHTS_KEPT - 1]?.date).toBe('2026-12-01');
  });

  it('files one idea for a spec flaky on 3 nights and does not duplicate it on the next call', () => {
    seed(twoBad);
    expect(recordAndFile(stat(5), '2026-12-01T02:00:00Z', root)).toEqual([IDEA]);
    const text = readFileSync(resolve(root, IDEA), 'utf8');
    expect(text).toContain('status: idea');
    expect(recordAndFile(stat(5), '2026-12-02T02:00:00Z', root)).toEqual([]);
    expect(readdirSync(resolve(root, 'ideas/brainstorm'))).toHaveLength(1);
    expect(readFileSync(resolve(root, IDEA), 'utf8')).toBe(text);
  });

  it('does not file when an idea is already in-progress', () => {
    seed(twoBad);
    mkdirSync(resolve(root, 'ideas/in-progress'), { recursive: true });
    writeFileSync(resolve(root, IDEA.replace('brainstorm', 'in-progress')), 'x');
    expect(recordAndFile(stat(5), '2026-12-01T02:00:00Z', root)).toEqual([]);
    expect(existsSync(resolve(root, IDEA))).toBe(false);
  });

  it('a torn history file throws and is left untouched (no silent reset to empty)', () => {
    const torn = '{"tests/e2e/foo.spec.ts":[{"date":"2026-11-3';
    writeFileSync(resolve(root, NIGHTS_PATH), torn);
    expect(() => recordAndFile(stat(5), '2026-12-01T02:00:00Z', root)).toThrow();
    expect(readFileSync(resolve(root, NIGHTS_PATH), 'utf8')).toBe(torn);
  });
});

describe('atomic history writes', () => {
  it('a torn history file is reported on stderr, not silently', () => {
    writeFileSync(resolve(root, NIGHTS_PATH), '{"a":[');
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(() => recordAndFile(stat(5), '2026-12-01T02:00:00Z', root)).toThrow();
      expect(spy.mock.calls.map((c) => String(c[0])).join('')).toContain('NOT reset');
    } finally {
      spy.mockRestore();
    }
  });

  it('a crash mid-write leaves the old file whole and no temp file behind', () => {
    const file = resolve(root, NIGHTS_PATH);
    writeFileSync(file, '{"old":[]}');
    const crash = (p: string, d: string) => {
      writeFileSync(p, d.slice(0, 3));
      throw new Error('crash');
    };
    expect(() => {
      writeFileAtomic(file, '{"new":[1,2,3]}', crash);
    }).toThrow('crash');
    expect(readFileSync(file, 'utf8')).toBe('{"old":[]}');
    expect(readdirSync(resolve(root, 'tools/ci'))).toEqual(['flake-nights.json']);
  });
});
