import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyClose, closeKnownRed, greenRunsFromHistory, isKnownUnitRed, parseKnownRed, proposeClose } from '../../tools/ci/known-red';

import { repoRoot as root } from './helpers/repo-root';
const raw = JSON.parse(readFileSync(join(root, 'tools/ci/known-red.json'), 'utf8')) as { schema?: unknown; entries?: unknown };

describe('tools/ci/known-red.json', () => {
  it('has schema 1 and an entries array', () => {
    expect(raw.schema).toBe(1);
    expect(Array.isArray(raw.entries)).toBe(true);
  });

  it('every entry is complete and links an existing ideas/ file', () => {
    for (const e of raw.entries as Record<string, unknown>[]) {
      expect(typeof e['file'], 'file').toBe('string');
      expect(String(e['file'])).toMatch(/^tests\/e2e\/.+\.spec\.ts$/);
      expect(existsSync(join(root, String(e['file']))), `spec exists: ${String(e['file'])}`).toBe(true);
      expect(String(e['titleIncludes']).length, 'titleIncludes').toBeGreaterThan(0);
      expect(['P0', 'P1', 'P2']).toContain(e['tier']);
      expect(String(e['firstSeen'])).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(['open', 'fixed']).toContain(e['status']);
      expect(String(e['idea'])).toMatch(/^ideas\/.+\.md$/);
      expect(existsSync(join(root, String(e['idea']))), `idea exists: ${String(e['idea'])}`).toBe(true);
    }
  });
});

describe('parseKnownRed', () => {
  const ok = { file: 'tests/e2e/a.spec.ts', titleIncludes: 'x' };
  it('accepts object or bare array, drops malformed and fixed rows', () => {
    expect(parseKnownRed({ entries: [ok, { file: 1 }, null, { ...ok, titleIncludes: '' }, { ...ok, status: 'fixed' }] })).toEqual([ok]);
    expect(parseKnownRed([ok])).toEqual([ok]);
    expect(parseKnownRed(null)).toEqual([]);
    expect(parseKnownRed('x')).toEqual([]);
  });
});

describe('unit known-red entries', () => {
  const unit = { file: 'tests/repo/a.test.ts', titleIncludes: 'flaky thing', kind: 'unit' as const };
  it('old entries without kind still parse unchanged; bad kind is dropped', () => {
    const old = { file: 'tests/e2e/a.spec.ts', titleIncludes: 'x', status: 'open' };
    expect(parseKnownRed({ schema: 1, entries: [old] })).toEqual([old]);
    expect(parseKnownRed([unit, { ...unit, kind: 'bogus' }])).toEqual([unit]);
  });
  it('matches file + titleIncludes', () => {
    expect(isKnownUnitRed([unit], 'tests/repo/a.test.ts', 'suite > the flaky thing works')).toBe(true);
    expect(isKnownUnitRed([unit], './tests/repo/a.test.ts', 'flaky thing')).toBe(true);
  });
  it('non-matching is not known', () => {
    expect(isKnownUnitRed([unit], 'tests/repo/b.test.ts', 'flaky thing')).toBe(false);
    expect(isKnownUnitRed([unit], 'tests/repo/a.test.ts', 'other')).toBe(false);
    expect(isKnownUnitRed([{ ...unit, kind: undefined }], 'tests/repo/a.test.ts', 'flaky thing')).toBe(false);
  });
});

describe('closeKnownRed', () => {
  const sha = (c: string): string => c.repeat(40);
  const e = (file: string, extra: object = {}) => ({ file, titleIncludes: 't', firstSeen: '2026-11-29', status: 'open', ...extra });
  const never = (): boolean => false;

  it('closes an open entry when a green run is on a later day than firstSeen', () => {
    const r = closeKnownRed([e('a')], [{ sha: sha('a'), finishedAt: '2026-11-30T02:10:00Z' }], never);
    expect(r.closed).toHaveLength(1);
    expect(r.entries[0]).toMatchObject({ status: 'fixed', closedBy: sha('a'), closedAt: '2026-11-30T02:10:00Z' });
  });
  it('keeps an entry when the pass is the same day, or the entry has no reference', () => {
    expect(closeKnownRed([e('a')], [{ sha: sha('a'), finishedAt: '2026-11-29T23:00:00Z' }], never).closed).toEqual([]);
    expect(closeKnownRed([e('a', { firstSeen: undefined })], [{ sha: sha('a'), finishedAt: '2026-12-05T00:00:00Z' }], never).closed).toEqual([]);
  });
  it('uses redSha ancestry when recorded', () => {
    const pass = [{ sha: sha('b'), finishedAt: '2026-11-29T01:00:00Z' }];
    expect(closeKnownRed([e('a', { redSha: sha('a') })], pass, (p, r) => p === sha('b') && r === sha('a')).closed).toHaveLength(1);
    expect(closeKnownRed([e('a', { redSha: sha('a') })], pass, never).closed).toEqual([]);
  });
  it('keeps a unit entry open after a green e2e pass', () => {
    const u = e('tests/repo/a.test.ts', { kind: 'unit' });
    const r = closeKnownRed([u], [{ sha: sha('a'), finishedAt: '2026-11-30T02:10:00Z' }, { spec: 'tests/repo/a.test.ts', sha: sha('b'), finishedAt: '2026-11-30T03:00:00Z' }], never);
    expect(r.closed).toEqual([]);
    expect(r.entries[0]).toEqual(u);
  });
  it('a rerun record closes only its own spec; fixed rows are untouched', () => {
    const r = closeKnownRed([e('a'), e('b'), e('c', { status: 'fixed' })], [{ spec: 'b', sha: sha('c'), finishedAt: '2026-11-30T09:00:00Z' }], never);
    expect(r.closed.map((x) => x.file)).toEqual(['b']);
    expect(r.entries[0]?.status).toBe('open');
    expect(r.entries[2]).toEqual(e('c', { status: 'fixed' }));
  });
});

describe('greenRunsFromHistory', () => {
  it('keeps only pass lines with a sha and finish time, skipping corrupt lines', () => {
    const ok = JSON.stringify({ state: 'pass', sha: 'a'.repeat(40), finishedAt: '2026-11-30T02:00:00Z' });
    const red = JSON.stringify({ state: 'red', sha: 'b'.repeat(40), finishedAt: '2026-11-30T02:00:00Z' });
    expect(greenRunsFromHistory([ok, red, 'not json', JSON.stringify({ state: 'pass', sha: 'x', finishedAt: 'y' })])).toEqual([{ sha: 'a'.repeat(40), finishedAt: '2026-11-30T02:00:00Z' }]);
  });
});

describe('proposeClose (nightly collect)', () => {
  it('records closable entries in the status dir and leaves the tracked file byte-identical', () => {
    const dir = join(root, '.scratch', 'known-red-propose-test');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(join(dir, 'tools/ci'), { recursive: true });
    mkdirSync(join(dir, 'status'), { recursive: true });
    try {
      const p = join(dir, 'tools/ci/known-red.json');
      writeFileSync(p, JSON.stringify({ schema: 1, entries: [{ file: 'a', titleIncludes: 't', firstSeen: '2026-11-28', status: 'open' }] }));
      const before = readFileSync(p, 'utf8');
      const closed = proposeClose(dir, join(dir, 'status'), { sha: 'a'.repeat(40), finishedAt: '2026-11-30T02:00:00Z' }, () => false);
      expect(closed).toHaveLength(1);
      expect(readFileSync(p, 'utf8')).toBe(before);
      const rec = JSON.parse(readFileSync(join(dir, 'status', 'known-red-closable.json'), 'utf8')) as { closable: { file: string }[] };
      expect(rec.closable.map((x) => x.file)).toEqual(['a']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('applyClose', () => {
  it('rewrites the file only when something closed and keeps other keys', () => {
    const dir = join(root, '.scratch', 'known-red-close-test');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(join(dir, 'tools/ci'), { recursive: true });
    try {
      const p = join(dir, 'tools/ci/known-red.json');
      writeFileSync(p, JSON.stringify({ schema: 1, entries: [{ file: 'a', titleIncludes: 't', firstSeen: '2026-11-28', status: 'open' }] }));
      expect(applyClose(dir, [{ sha: 'a'.repeat(40), finishedAt: '2026-11-29T00:00:00Z' }], () => false)).toHaveLength(1);
      const after = JSON.parse(readFileSync(p, 'utf8')) as { schema: number; entries: { status: string }[] };
      expect(after.schema).toBe(1);
      expect(after.entries[0]?.status).toBe('fixed');
      const before = readFileSync(p, 'utf8');
      expect(applyClose(dir, [{ sha: 'a'.repeat(40), finishedAt: '2026-12-09T00:00:00Z' }], () => false)).toEqual([]);
      expect(readFileSync(p, 'utf8')).toBe(before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
