import { describe, expect, it } from 'vitest';
import { markKnownRed } from '../../tools/ci/evidence-known-red';
import type { EvidenceRow } from '../../tools/ci/evidence';
import type { KnownRedEntry } from '../../tools/ci/known-red';

const row = (o: Partial<EvidenceRow>): EvidenceRow => ({ sha: 'a', tree: 't', check: 'e2e-full', verdict: 'red', coverage: 'full', ranOn: 'pc', at: '2026-12-16T00:00:00Z', logRef: 'x', ...o });
const kr: KnownRedEntry[] = [{ file: 'tests/e2e/menu.spec.ts', titleIncludes: 'opens' }, { file: 'tests/unit/u.test.ts', kind: 'unit', titleIncludes: 'zed' }];

describe('markKnownRed', () => {
  it('marks a red e2e-full row whose failures are all recorded (basename match)', () => {
    const out = markKnownRed([row({})], kr, { a: [{ file: 'menu.spec.ts', title: 'menu opens fast' }] });
    expect(out[0]?.knownRed).toBe(true);
  });
  it('does not mark when one failure is unrecorded, none are listed, or the entry is a unit one', () => {
    expect(markKnownRed([row({})], kr, { a: [{ file: 'menu.spec.ts', title: 'opens' }, { file: 'other.spec.ts', title: 'opens' }] })[0]?.knownRed).toBeUndefined();
    expect(markKnownRed([row({})], kr, {})[0]?.knownRed).toBeUndefined();
    expect(markKnownRed([row({})], kr, { a: [{ file: 'tests/unit/u.test.ts', title: 'zed' }] })[0]?.knownRed).toBeUndefined();
  });
  it('leaves ok rows and other checks alone, drops a stale mark, and does not mutate', () => {
    const ok = row({ verdict: 'ok' });
    const gate = row({ check: 'gate-commit' });
    const stale = row({ sha: 'b', knownRed: true });
    const out = markKnownRed([ok, gate, stale], kr, { a: [{ file: 'menu.spec.ts', title: 'opens' }] });
    expect(out[0]).toBe(ok);
    expect(out[1]).toBe(gate);
    expect(out[2]?.knownRed).toBeUndefined();
    expect(stale.knownRed).toBe(true);
  });
});
