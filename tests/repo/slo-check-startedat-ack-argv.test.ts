import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACKS_FILE, main, STATUS_FILE } from '../../tools/ci/slo-check';
import { gitInit } from './helpers/git-fixture';

const NOW = new Date(2026, 11, 1, 12, 0);
const DEPLOY_OK = (): { sha: string; runs: []; pushedMs: number } => ({ sha: 'a'.repeat(40), runs: [], pushedMs: NOW.getTime() });
let repo = '';
let gateDir = '';
const run = (...argv: string[]): number => main([...argv], repo, NOW, NOW.getHours() * 60 + NOW.getMinutes(), () => [], DEPLOY_OK);
const status = (): { findings: { stage: string; level: string; cause: string; missed: number }[] } =>
  JSON.parse(readFileSync(join(gateDir, STATUS_FILE), 'utf8')) as never;

beforeEach(() => {
  const scratch = resolve(import.meta.dirname, '../../.scratch');
  mkdirSync(scratch, { recursive: true });
  repo = mkdtempSync(join(scratch, 'slo-startedat-'));
  gitInit(repo, ['-b', 'main']);
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init'], { cwd: repo, timeout: 60_000 });
  gateDir = join(repo, '.git', 'tte-gate');
  mkdirSync(join(gateDir, 'rest'), { recursive: true });
  writeFileSync(join(gateDir, 'rest', 'nightly-status.json'), JSON.stringify({ state: 'pass', startedAt: new Date(2026, 10, 29, 10, 5).toISOString() }));
  writeFileSync(join(gateDir, 'nightly-history.jsonl'), '');
  writeFileSync(join(gateDir, 'detect-runs.json'), JSON.stringify({ runs: [new Date(NOW.getTime() - 60_000).toISOString()] }));
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => { vi.restoreAllMocks(); });

describe('slo-check unparseable startedAt', () => {
  it('a garbage nightly startedAt is an unreadable input (warn or worse), never ok, no NaN', () => {
    writeFileSync(join(gateDir, 'nightly-status.json'), JSON.stringify({ state: 'pending', startedAt: 'garbage' }));
    expect(run('--diagnose-exit', '0')).toBeGreaterThanOrEqual(30);
    const f = status().findings;
    expect(f.some((x) => x.stage === 'slo-inputs' && x.cause.includes('nightly-status.json'))).toBe(true);
    expect(JSON.stringify(f)).not.toContain('null');
    expect(f.every((x) => Number.isFinite(x.missed))).toBe(true);
  });
  it('a garbage rest startedAt is an unreadable input', () => {
    writeFileSync(join(gateDir, 'rest', 'nightly-status.json'), JSON.stringify({ state: 'pending', startedAt: 'garbage' }));
    expect(run('--diagnose-exit', '0')).toBeGreaterThanOrEqual(30);
    expect(status().findings.some((x) => x.stage === 'slo-inputs' && x.cause.includes('rest/nightly-status.json'))).toBe(true);
  });
});

describe('slo-check --ack argv', () => {
  const acksPath = (): string => join(gateDir, ACKS_FILE);
  it('rejects a flag as the note or the stage with exit 2 and writes no acks file', () => {
    expect(run('--drill', '--ack', 'drill', '--json')).toBe(2);
    expect(run('--drill', '--ack', '--json')).toBe(2);
    expect(run('--drill', '--ack', '--json', 'note')).toBe(2);
    expect(existsSync(acksPath())).toBe(false);
  });
});
