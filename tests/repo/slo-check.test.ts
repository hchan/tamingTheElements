import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACKS_FILE, checkJsonl, detectLastRunMs, main, parseLaunchdReds, STATUS_FILE } from '../../tools/ci/slo-check';
import { gitInit } from './helpers/git-fixture';

/** main() of tools/ci/slo-check.ts against a throwaway git repo under .scratch; clock injected (local noon), diagnose probe overridden. */
const NOW = new Date(2026, 11, 1, 12, 0);
const DEPLOY_OK = (): { sha: string; runs: []; pushedMs: number } => ({ sha: 'a'.repeat(40), runs: [], pushedMs: NOW.getTime() });
let repo = '';
let gateDir = '';
let launchd: string[] | undefined = [];
const run = (...argv: string[]): number => main([...argv], repo, NOW, NOW.getHours() * 60 + NOW.getMinutes(), () => launchd, DEPLOY_OK);
const status = (): { findings: { stage: string; level: string; acked: boolean; missed: number; cause: string }[] } =>
  JSON.parse(readFileSync(join(gateDir, STATUS_FILE), 'utf8')) as never;

beforeEach(() => {
  const scratch = resolve(import.meta.dirname, '../../.scratch');
  mkdirSync(scratch, { recursive: true });
  repo = mkdtempSync(join(scratch, 'slo-check-'));
  gitInit(repo, ['-b', 'main']);
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init'], { cwd: repo, timeout: 60_000 });
  gateDir = join(repo, '.git', 'tte-gate');
  // The weekly rest run (slot Sun 2026-11-29 10:00) is served, so the exit-code cases below are about the stage under test.
  mkdirSync(join(gateDir, 'rest'), { recursive: true });
  writeFileSync(join(gateDir, 'rest', 'nightly-status.json'), JSON.stringify({ state: 'pass', startedAt: new Date(2026, 10, 29, 10, 5).toISOString() }));
  writeFileSync(join(gateDir, 'nightly-history.jsonl'), '');
  // The red detector ran a minute ago, so the detect stage is ok unless a case removes the file.
  writeFileSync(join(gateDir, 'detect-runs.json'), JSON.stringify({ runs: [new Date(NOW.getTime() - 60_000).toISOString()] }));
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => { vi.restoreAllMocks(); });

const pendingNightly = (daysAgo: number): void => {
  mkdirSync(gateDir, { recursive: true });
  const startedAt = new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();
  writeFileSync(join(gateDir, 'nightly-status.json'), JSON.stringify({ state: 'pending', startedAt }));
};

describe('slo-check main exit codes', () => {
  it('0 when nothing is missed', () => { expect(run('--diagnose-exit', '0')).toBe(0); });
  it('30 warn: diagnose exit 20 (push missed once)', () => {
    expect(run('--diagnose-exit', '20')).toBe(30);
    expect(status().findings.find((f) => f.stage === 'push')?.level).toBe('warn');
  });
  it('31 breach: no detect-runs.json (the detector never ran)', () => {
    rmSync(join(gateDir, 'detect-runs.json'));
    expect(run('--diagnose-exit', '0')).toBe(31);
    expect(status().findings.find((f) => f.stage === 'detect')?.level).toBe('breach');
  });
  it('31 breach: drill', () => { expect(run('--drill')).toBe(31); });
  it('a missing or non-numeric --diagnose-exit value is unknown (22), never ok', () => {
    for (const argv of [['--diagnose-exit'], ['--diagnose-exit', 'abc'], ['--diagnose-exit', '--json'], ['--diagnose-exit', '256'], ['--diagnose-exit', '-1'], ['--diagnose-exit', '1.5']]) {
      expect(run(...argv), argv.join(' ')).toBe(30);
    }
  });
  it('30 warn: diagnose exit 22 (unknown, as a timeout reports) is never ok', () => { expect(run('--diagnose-exit', '22')).toBe(30); });
  it('push stage is warn or worse when node_modules/.bin/tsx is missing (never fails open)', () => {
    expect(run()).toBeGreaterThanOrEqual(30);
    expect(['warn', 'breach', 'escalate']).toContain(status().findings.find((f) => f.stage === 'push')?.level);
  });
  it('32 escalate: nightly pending three days', () => {
    pendingNightly(3);
    expect(run('--diagnose-exit', '0')).toBe(32);
  });
});

describe('slo-check --ack', () => {
  it('stores the ack at the current missed count and the acked finding no longer sets the exit', () => {
    expect(run('--drill', '--ack', 'drill', 'did it')).toBe(0);
    const acks = JSON.parse(readFileSync(join(gateDir, ACKS_FILE), 'utf8')) as Record<string, { missed: number; note: string; at: string }>;
    expect(acks['drill']).toEqual({ missed: 2, note: 'did it', at: NOW.toISOString() });
    expect(status().findings[0]?.acked).toBe(true);
  });
  it('an ack expires when the missed count grows', () => {
    pendingNightly(1); // missed 2 (breach)
    expect(run('--diagnose-exit', '0', '--ack', 'nightly', 'looked')).toBe(0);
    expect(run('--diagnose-exit', '0')).toBe(0);
    pendingNightly(3); // missed 4, above the ack
    expect(run('--diagnose-exit', '0')).toBe(32);
    expect(status().findings.find((f) => f.stage === 'nightly')?.acked).toBe(false);
  });
  it('usage error (2) without a note or for an unknown stage; nothing stored', () => {
    expect(run('--diagnose-exit', '0', '--ack', 'nightly')).toBe(2);
    expect(run('--diagnose-exit', '0', '--ack', 'nope', 'x')).toBe(2);
    expect(() => readFileSync(join(gateDir, ACKS_FILE), 'utf8')).toThrow();
  });
});

describe('slo-check unreadable inputs', () => {
  const inputs = (): string[] => status().findings.filter((f) => f.stage === 'slo-inputs').map((f) => f.cause);
  it('quiet when every input is readable or missing', () => {
    expect(run('--diagnose-exit', '0')).toBe(0);
    expect(inputs()).toEqual([]);
  });
  it('warns when git cannot read main', () => {
    execFileSync('git', ['update-ref', '-d', 'refs/heads/main'], { cwd: repo, timeout: 60_000 });
    expect(run('--diagnose-exit', '0')).toBeGreaterThanOrEqual(30);
    expect(inputs()).toEqual(['slo-inputs: git log main unreadable']);
  });
  it('warns on a corrupt nightly-status.json', () => {
    writeFileSync(join(gateDir, 'nightly-status.json'), '{not json');
    expect(run('--diagnose-exit', '0')).toBeGreaterThanOrEqual(30);
    expect(inputs()).toEqual(['slo-inputs: tte-gate/nightly-status.json unreadable']);
  });
  it('warns on a corrupt slo-acks.json and names it on stderr', () => {
    writeFileSync(join(gateDir, ACKS_FILE), '{torn');
    expect(run('--diagnose-exit', '0')).toBeGreaterThanOrEqual(30);
    expect(inputs()).toEqual(['slo-inputs: tte-gate/slo-acks.json unreadable']);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('slo-acks.json');
  });
  it('warns on a corrupt detect-runs.json', () => {
    writeFileSync(join(gateDir, 'detect-runs.json'), '{torn');
    expect(run('--diagnose-exit', '0')).toBeGreaterThanOrEqual(30);
    expect(inputs()).toEqual(['slo-inputs: tte-gate/detect-runs.json unreadable']);
  });
});

describe('slo-check torn JSONL lines and missing history', () => {
  const causes = (): string[] => status().findings.filter((f) => f.stage === 'slo-inputs').map((f) => f.cause);
  it('a torn final line is ignored', () => {
    writeFileSync(join(gateDir, 'runs.jsonl'), '{"a":1}\n{"b":');
    expect(run('--diagnose-exit', '0')).toBe(0);
    expect(causes()).toEqual([]);
  });
  it('a torn middle line warns with its line number and a stderr line', () => {
    writeFileSync(join(gateDir, 'runs.jsonl'), '{"a":1}\n{"b":\n{"c":1}\n');
    writeFileSync(join(gateDir, 'nightly-history.jsonl'), 'oops\n{"x":1}\n');
    expect(run('--diagnose-exit', '0')).toBeGreaterThanOrEqual(30);
    expect(causes()).toEqual(['slo-inputs: runs.jsonl line 2 unreadable', 'slo-inputs: nightly-history.jsonl line 1 unreadable']);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('runs.jsonl line 2'));
  });
  it('a missing nightly-history.jsonl warns', () => {
    rmSync(join(gateDir, 'nightly-history.jsonl'));
    expect(run('--diagnose-exit', '0')).toBeGreaterThanOrEqual(30);
    expect(causes()).toEqual(['slo-inputs: nightly-history.jsonl missing (nightly never recorded)']);
  });
});

describe('slo-check launchd jobs', () => {
  const causes = (): string[] => status().findings.filter((f) => f.stage === 'launchd').map((f) => f.cause);
  afterEach(() => { launchd = []; });
  it('quiet when every job is loaded and current', () => {
    expect(run('--diagnose-exit', '0')).toBe(0);
    expect(causes()).toEqual([]);
  });
  it('warns when redmain-fix-tick is not loaded', () => {
    launchd = ['dev.tte.redmain-fix-tick not loaded'];
    expect(run('--diagnose-exit', '0')).toBe(30);
    expect(causes()).toEqual(['launchd: dev.tte.redmain-fix-tick not loaded']);
  });
  it('warns on a stale plist and on an unreadable probe', () => {
    launchd = ['dev.tte.pc-gate-tick stale'];
    expect(run('--diagnose-exit', '0')).toBe(30);
    launchd = undefined;
    expect(run('--diagnose-exit', '0')).toBe(30);
    expect(causes()[0]).toContain('unknown');
  });
  it('parses RED lines from nightly:install --check', () => {
    expect(parseLaunchdReds('RED nightly-install: dev.tte.a not loaded\nRED nightly-install: dev.tte.b stale\n1 of 9 defined jobs\n')).toEqual(['dev.tte.a not loaded', 'dev.tte.b stale']);
  });
});

describe('checkJsonl and detectLastRunMs', () => {
  const scratch = resolve(import.meta.dirname, '../../.scratch');
  mkdirSync(scratch, { recursive: true });
  const root = mkdtempSync(join(scratch, 'slo-jsonl-'));
  afterAll(() => { rmSync(root, { recursive: true, force: true }); });
  let n = 0;
  const fresh = (): string => { const d = join(root, String(n++)); mkdirSync(d); return d; };
  const jsonl = (text: string): { p: string; bad: string[] } => {
    const p = join(fresh(), 'x.jsonl');
    writeFileSync(p, text);
    return { p, bad: [] };
  };

  it('checkJsonl on a missing path adds nothing', () => {
    const bad: string[] = [];
    checkJsonl(join(fresh(), 'nope.jsonl'), bad);
    expect(bad).toEqual([]);
  });
  it('checkJsonl flags a torn middle line by number and name', () => {
    const { p, bad } = jsonl('{"a":1}\n{torn\n{"b":2}\n');
    checkJsonl(p, bad);
    expect(bad).toEqual(['x.jsonl line 2']);
  });
  it('checkJsonl ignores a torn last line (live writer)', () => {
    const { p, bad } = jsonl('{"a":1}\n{"b":');
    checkJsonl(p, bad);
    expect(bad).toEqual([]);
  });
  it('checkJsonl ignores trailing blank lines, so the last real line stays exempt', () => {
    const { p, bad } = jsonl('{"a":1}\n{torn\n\n  \n\n');
    checkJsonl(p, bad);
    expect(bad).toEqual([]);
  });

  it('detectLastRunMs returns the max ISO time and skips junk entries', () => {
    const d = fresh();
    const a = '2026-12-01T10:00:00.000Z';
    const b = '2026-12-02T10:00:00.000Z';
    writeFileSync(join(d, 'detect-runs.json'), JSON.stringify({ runs: [b, a, 'junk', 5] }));
    const bad: string[] = [];
    expect(detectLastRunMs(d, bad)).toBe(Date.parse(b));
    expect(bad).toEqual([]);
  });
  it('detectLastRunMs is undefined without the file and adds nothing', () => {
    const bad: string[] = [];
    expect(detectLastRunMs(fresh(), bad)).toBeUndefined();
    expect(bad).toEqual([]);
  });
  it('detectLastRunMs is undefined for a corrupt file and records it in bad', () => {
    const d = fresh();
    writeFileSync(join(d, 'detect-runs.json'), '{not json');
    const bad: string[] = [];
    expect(detectLastRunMs(d, bad)).toBeUndefined();
    expect(bad).toEqual([`${String(n - 1)}/detect-runs.json`]);
  });
});
