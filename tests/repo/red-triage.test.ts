import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { KnownRedEntry } from '../../tools/ci/known-red';
import { addTriageNotice, readNotices } from '../../tools/ci/red-notices';
import { classify, filesIdea, overlapScore, rankSuspects, triage, type Suspect } from '../../tools/ci/red-triage';

const sha = 'a'.repeat(40);
const sus = (h: string, files: string[]): Suspect => ({ sha: h.repeat(40), subject: `Merge ${h}`, files });
const base = { sha, failed: ['tests/repo/x.test.ts:12'], known: [] as KnownRedEntry[], suspects: [] as Suspect[] };

describe('red triage (pure)', () => {
  it('overlapScore counts a touched file once whether it matches by path or by stem', () => {
    const failing = ['a/x.test.ts:12'];
    expect(overlapScore(sus('1', ['b/x.ts', 'a/x.test.ts']), failing)).toBe(2);
    expect(overlapScore(sus('1', ['a/x.test.ts']), failing)).toBe(1);
    expect(overlapScore(sus('1', ['./a/x.test.ts', 'a/y.ts']), failing)).toBe(1);
    expect(overlapScore(sus('1', ['a/y.ts']), failing)).toBe(0);
    expect(overlapScore(sus('1', ['b\\x.spec.ts']), failing)).toBe(1);
  });

  it('PC fail + Mac pass is env-only (was dismissed as flaky) and files an idea', () => {
    const r = triage({ ...base, macRepro: 'pass', pcRepro: 'fail' });
    expect(r.class).toBe('env-only');
    expect(filesIdea(r.class)).toBe(true);
    expect(r.ideaSlug).toBe('red-env-only-aaaaaaa');
    expect(r.brief).toContain('tests/repo/x.test.ts:12');
    expect(r.brief).toContain('merge:queue --fix');
  });
  it('a known-red file is known and files no idea', () => {
    const known: KnownRedEntry[] = [{ file: 'tests/repo/x.test.ts', kind: 'unit', titleIncludes: 'x' }];
    const r = triage({ ...base, failed: ['tests/repo/x.test.ts'], known, macRepro: 'fail', pcRepro: 'fail' });
    expect(r.class).toBe('known');
    expect(filesIdea(r.class)).toBe(false);
  });
  it('fails on both: regression, suspect touching the failing file first', () => {
    const r = triage({ ...base, macRepro: 'fail', pcRepro: 'fail', suspects: [sus('b', ['docs/a.md']), sus('c', ['tests/repo/x.ts', 'src/y.ts'])] });
    expect(r.class).toBe('regression');
    expect(r.suspects[0]?.sha).toBe('c'.repeat(40));
    expect(r.brief.indexOf('ccccccc')).toBeLessThan(r.brief.indexOf('bbbbbbb'));
  });
  it('flaky, infra and ranking stability', () => {
    expect(classify({ ...base, macRepro: 'pass', pcRepro: 'pass' })).toBe('flaky');
    expect(classify({ ...base, macRepro: 'unknown', pcRepro: 'unknown' })).toBe('infra');
    expect(classify({ ...base, failed: [], macRepro: 'fail', pcRepro: 'fail' })).toBe('infra');
    const a = sus('d', []);
    const b = sus('e', []);
    expect(rankSuspects([a, b], ['x.test.ts'])).toEqual([a, b]);
  });
  it('red-notices gets one line per triage result', () => {
    const dir = mkdtempSync(join(tmpdir(), 'red-triage-'));
    try {
      const t = triage({ ...base, macRepro: 'pass', pcRepro: 'fail', suspects: [sus('c', ['tests/repo/x.ts'])] });
      addTriageNotice(dir, { at: new Date(2026, 11, 1), sha, failed: base.failed, triage: t });
      expect(readNotices(dir)[0]?.detail?.[0]).toMatch(/^triage env-only: top suspect ccccccc/);
      expect(readFileSync(join(dir, 'red-notices.jsonl'), 'utf8')).toContain('red-env-only-aaaaaaa');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
