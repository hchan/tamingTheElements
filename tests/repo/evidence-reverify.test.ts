import { describe, expect, it } from 'vitest';
import { explain, type EvidenceRow } from '../../tools/ci/evidence';
import { fakeSha } from './helpers/fake-sha';

const S = fakeSha('a');
const B = fakeSha('b');
const C = fakeSha('c');
const D = fakeSha('d');
const tree = (sha: string): string => `t-${sha.slice(0, 4)}`;
const row = (sha: string, check: EvidenceRow['check'], over: Partial<EvidenceRow> = {}): EvidenceRow =>
  ({ sha, tree: tree(sha), check, verdict: 'ok', coverage: 'full', ranOn: 'pc', at: 'now', logRef: 'l', ...over });
const gate = (over: Partial<EvidenceRow> = {}): EvidenceRow => row(S, 'gate-commit', over);
const fullRed = (sha: string): EvidenceRow => row(sha, 'e2e-full', { verdict: 'red' });
const rv = (over: Partial<EvidenceRow> = {}): EvidenceRow => row(S, 'e2e-specs', { coverage: 'partial', reverifyOf: B, specs: ['a.spec.ts'], ...over });
const rc = { sha: S, tree: tree(S) };

describe('e2e-full via red-spec re-verify', () => {
  it('accepts when the re-verify of the newest full run is ok and a PC gate-commit is ok', () => {
    expect(explain(rc, [gate(), fullRed(B), rv()])).toEqual([]);
  });
  it('accepts a re-verify that is red with only known reds', () => {
    expect(explain(rc, [gate(), fullRed(B), rv({ verdict: 'red', knownRed: true })])).toEqual([]);
  });
  it('refuses when a newer e2e-full exists at another sha', () => {
    expect(explain(rc, [gate(), fullRed(B), rv(), fullRed(C)])).not.toEqual([]);
  });
  it('refuses when the re-verify is red', () => {
    expect(explain(rc, [gate(), fullRed(B), rv({ verdict: 'red' })])).not.toEqual([]);
  });
  it('refuses when the gate-commit ran on the mac', () => {
    expect(explain(rc, [gate({ ranOn: 'mac-gate' }), fullRed(B), rv()])).not.toEqual([]);
  });
  it('refuses when the re-verify is of an older base', () => {
    expect(explain(rc, [gate(), fullRed(D), fullRed(B), rv({ reverifyOf: D })])).not.toEqual([]);
  });
  it('refuses when the re-verify is older than the full run', () => {
    expect(explain(rc, [gate(), rv(), fullRed(B)])).not.toEqual([]);
  });
});
