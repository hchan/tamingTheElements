import { appendFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendEvidence, explain, explainPush, pushable, readEvidence, type EvidenceRow } from '../../tools/ci/evidence';
import { isProof, result } from '../../tools/ci/result';

const rc = { sha: 'a'.repeat(40), tree: 'b'.repeat(40) };
const row = (o: Partial<EvidenceRow>): EvidenceRow => ({ ...rc, check: 'gate-commit', verdict: 'ok', coverage: 'full', ranOn: 'mac', at: '2026-11-30T00:00:00Z', logRef: 'log', ...o });
const gate = row({});
const e2e = row({ check: 'e2e-full', ranOn: 'pc' });

describe('pushable', () => {
  it('passes with full gate-commit, full e2e-full and ancestry', () => {
    expect(pushable(rc, [gate, e2e], true)).toBe(true);
    expect(explainPush(rc, [gate, e2e], true)).toEqual([]);
  });
  it('blocks when ancestry is missing', () => {
    expect(pushable(rc, [gate, e2e], false)).toBe(false);
    expect(explainPush(rc, [gate, e2e], false)[0]).toContain('not an ancestor');
  });
  it.each([
    ['gate-commit missing', [e2e]],
    ['e2e-full missing', [gate]],
    ['gate-commit partial', [row({ coverage: 'partial' }), e2e]],
    ['e2e-full partial', [gate, row({ check: 'e2e-full', coverage: 'partial' })]],
    ['gate-commit red', [row({ verdict: 'red' }), e2e]],
    ['gate-commit known-red is not allowed', [row({ verdict: 'red', knownRed: true }), e2e]],
    ['e2e-full red unknown', [gate, row({ check: 'e2e-full', verdict: 'red' })]],
    ['e2e-full infra-lost', [gate, row({ check: 'e2e-full', verdict: 'infra-lost' })]],
    ['e2e-specs does not stand in for e2e-full', [gate, row({ check: 'e2e-specs' })]],
    ['other sha', [row({ sha: 'c'.repeat(40) }), row({ check: 'e2e-full', sha: 'c'.repeat(40) })]],
    ['other tree', [row({ tree: 'd'.repeat(40) }), e2e]],
  ])('blocks: %s', (_n, ev) => {
    expect(pushable(rc, ev, true)).toBe(false);
    expect(explain(rc, ev).every((r) => /^(gate-commit|e2e-full|evidence ledger)/.test(r))).toBe(true);
  });
  it('explains a missing gate-commit with exactly one gate-commit reason', () => {
    const reasons = explain(rc, [e2e]);
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toMatch(/^gate-commit/);
  });
  it('allows known-red full e2e-full only', () => {
    expect(pushable(rc, [gate, row({ check: 'e2e-full', verdict: 'red', knownRed: true })], true)).toBe(true);
    expect(pushable(rc, [gate, row({ check: 'e2e-full', verdict: 'red', knownRed: true, coverage: 'partial' })], true)).toBe(false);
  });
  it('newest row wins', () => {
    expect(pushable(rc, [row({ verdict: 'red' }), gate, e2e], true)).toBe(true);
    expect(pushable(rc, [gate, e2e, row({ verdict: 'red' })], true)).toBe(false);
  });
});

describe('explain', () => {
  it('names each missing piece', () => {
    expect(explain(rc, [row({ coverage: 'partial' })])).toEqual(['gate-commit: ok but coverage is partial', `e2e-full: no evidence for ${rc.sha.slice(0, 9)}`]);
    expect(explain(rc, [row({ verdict: 'red' }), row({ check: 'e2e-full', verdict: 'infra-lost' })])).toEqual(['gate-commit: verdict red', 'e2e-full: verdict infra-lost']);
  });
});

describe('ledger io', () => {
  let dir = '';
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  it('round-trips, creates the dir, skips malformed lines', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    dir = mkdtempSync(join(process.cwd(), '.scratch', 'evidence-'));
    const p = join(dir, 'sub', 'evidence.jsonl');
    expect(readEvidence(p)).toEqual([]);
    appendEvidence(row({}), p);
    appendFileSync(p, 'not json\n{"sha":1}\n\n');
    appendEvidence(row({ check: 'unit' }), p);
    expect(readEvidence(p).map((r) => r.check)).toEqual(['gate-commit', 'unit']);
  });
  it('a torn last row does not swallow the next row (red stays visible, fails closed)', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    dir = mkdtempSync(join(process.cwd(), '.scratch', 'evidence-'));
    const p = join(dir, 'evidence.jsonl');
    appendEvidence(gate, p);
    appendEvidence(e2e, p);
    appendFileSync(p, '{"sha":"x"');
    appendEvidence(row({ verdict: 'red' }), p);
    const rows = readEvidence(p);
    expect(rows[rows.length - 1]?.verdict).toBe('red');
    expect(pushable(rc, rows, true)).toBe(false);
  });
  it('an unparsable row in the middle makes the ledger NOT pushable and is reported with file:line', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    dir = mkdtempSync(join(process.cwd(), '.scratch', 'evidence-'));
    const p = join(dir, 'evidence.jsonl');
    appendEvidence(gate, p);
    appendEvidence(e2e, p);
    appendFileSync(p, '{"sha":"torn red"\n');
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    let rows: ReturnType<typeof readEvidence>;
    let written: string[];
    try { rows = readEvidence(p); written = err.mock.calls.map((c) => String(c[0])); } finally { err.mockRestore(); }
    expect(rows.length).toBe(2);
    expect(written.join('')).toContain(`${p}:3`);
    expect(pushable(rc, rows, true)).toBe(false);
    expect(explainPush(rc, rows, true).join(' ')).toContain(`unreadable: ${p}:3`);
  });
});

describe('result', () => {
  it('only a full ok is proof', () => {
    expect(isProof(result('ok'))).toBe(true);
    expect(isProof(result('ok', 'partial'))).toBe(false);
    expect(isProof(result('red'))).toBe(false);
    expect(result('ok', 'full', 'pc')).toEqual({ verdict: 'ok', coverage: 'full', ranOn: 'pc' });
  });
});
