import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { main } from '../../tools/ci/slo-check';
import { gitInit } from './helpers/git-fixture';

/** The last stdout line of slo-check is its own exit code (fixture repo under .scratch, never the real tte-gate dir). */
const NOW = new Date(2026, 11, 1, 12, 0);
const DEPLOY_OK = (): { sha: string; runs: []; pushedMs: number } => ({ sha: 'a'.repeat(40), runs: [], pushedMs: NOW.getTime() });
let repo = '';
let out: string[] = [];

beforeEach(() => {
  const scratch = resolve(import.meta.dirname, '../../.scratch');
  mkdirSync(scratch, { recursive: true });
  repo = mkdtempSync(join(scratch, 'slo-exit-'));
  gitInit(repo, ['-b', 'main']);
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init'], { cwd: repo, timeout: 60_000 });
  const gate = join(repo, '.git', 'tte-gate');
  mkdirSync(join(gate, 'rest'), { recursive: true });
  writeFileSync(join(gate, 'rest', 'nightly-status.json'), JSON.stringify({ state: 'pass', startedAt: new Date(2026, 10, 29, 10, 5).toISOString() }));
  writeFileSync(join(gate, 'nightly-history.jsonl'), '');
  writeFileSync(join(gate, 'detect-runs.json'), JSON.stringify({ runs: [new Date(NOW.getTime() - 60_000).toISOString()] }));
  out = [];
  vi.spyOn(console, 'log').mockImplementation((m: unknown) => { out.push(String(m)); });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => { vi.restoreAllMocks(); });

const run = (...argv: string[]): number => main(argv, repo, NOW, 12 * 60, () => [], DEPLOY_OK);

it('prints slo-check exit 0 last when ok', () => {
  expect(run('--diagnose-exit', '0')).toBe(0);
  expect(out.at(-1)).toBe('slo-check exit 0');
});
it('prints slo-check exit 30 after the SLO line on warn', () => {
  expect(run('--diagnose-exit', '20')).toBe(30);
  expect(out.at(-1)).toBe('slo-check exit 30');
  expect(out[0]).toMatch(/^SLO WARN push/);
});
it('prints the exit code on an --ack run too', () => {
  const code = run('--diagnose-exit', '20', '--ack', 'push', 'looked');
  expect(out.at(-1)).toBe(`slo-check exit ${String(code)}`);
});
it('--json output stays pure JSON', () => {
  run('--diagnose-exit', '0', '--json');
  expect(() => { JSON.parse(out.join('\n')); }).not.toThrow();
});
