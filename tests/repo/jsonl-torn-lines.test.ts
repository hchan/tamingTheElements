import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readEvidenceCounted, type EvidenceRow } from '../../tools/ci/evidence';
import { parseFallbacksCounted, readFallbacksCounted } from '../../tools/ci/fallback-log';
import { parseJsonl, resetTornWarnings } from '../../tools/ci/jsonl-read';
import { readRunsCounted, type RunRow } from '../../tools/ci/run-ledger';
import { repoRoot as ROOT } from './helpers/repo-root';

mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/jsonl-torn-'));
let n = 0;
const fresh = (): string => {
  const d = join(scratch, String(++n));
  mkdirSync(d, { recursive: true });
  return d;
};
afterEach(() => {
  vi.restoreAllMocks();
});
beforeEach(() => {
  resetTornWarnings();
});
process.on('exit', () => {
  rmSync(scratch, { recursive: true, force: true });
});

const run: RunRow = { v: 1, runId: 'r1', event: 'start', kind: 'gate', machine: 'mac', sha: 'a', startedAt: '2026-12-01T00:00:00Z' };
const ev: EvidenceRow = { sha: 'a', tree: 'b', check: 'unit', verdict: 'ok', coverage: 'full', ranOn: 'mac', at: 'x', logRef: 'l' };
const stderr = () => vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

describe('parseJsonl', () => {
  it('counts unparseable lines, not shape rejects or blanks', () => {
    const r = parseJsonl('{"a":1}\n\n{"a":\n[1]\nnot json\n', (v) => (typeof v === 'object' && v !== null && 'a' in v ? v : undefined));
    expect(r.rows).toHaveLength(1);
    expect(r.torn).toBe(2);
  });
});

describe('torn lines are counted and warned once', () => {
  it('run ledger', () => {
    const d = fresh();
    writeFileSync(join(d, 'runs.jsonl'), `${JSON.stringify(run)}\n{"v":1,"runId":"r2\n${JSON.stringify(run)}\n{oops\n`);
    const w = stderr();
    const r = readRunsCounted(d);
    expect(r.rows).toHaveLength(2);
    expect(r.torn).toBe(2);
    readRunsCounted(d);
    const msgs = w.mock.calls.map((c) => String(c[0])).filter((m) => m.includes('torn'));
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toContain('runs.jsonl');
    expect(msgs[0]).toContain('2 torn');
  });

  it('evidence ledger', () => {
    const d = fresh();
    const p = join(d, 'evidence.jsonl');
    writeFileSync(p, `${JSON.stringify(ev)}\n{"sha":"a","tr\n`);
    const w = stderr();
    const r = readEvidenceCounted(p);
    expect(r.rows).toHaveLength(1);
    expect(r.torn).toBe(1);
    expect(String(w.mock.calls[0]?.[0])).toContain('evidence.jsonl');
  });

  it('fallback log', () => {
    const d = fresh();
    const p = join(d, 'fb.jsonl');
    writeFileSync(p, '{"ts":"t","id":"red-classify","trigger":"a","outcome":"b"}\n{"ts":\nzzz\n');
    const w = stderr();
    expect(parseFallbacksCounted(readFileSync(p, 'utf8')).torn).toBe(2);
    const r = readFallbacksCounted({ TTE_GATE_FALLBACK_LOG: p });
    expect(r.entries).toHaveLength(1);
    expect(r.torn).toBe(2);
    expect(String(w.mock.calls[0]?.[0])).toContain('2 torn');
  });

  it('a clean ledger is silent', () => {
    const d = fresh();
    writeFileSync(join(d, 'runs.jsonl'), `${JSON.stringify(run)}\n`);
    const w = stderr();
    expect(readRunsCounted(d).torn).toBe(0);
    expect(w).not.toHaveBeenCalled();
  });
});
