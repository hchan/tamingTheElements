import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gateRedProblems, pcNoteProblems, guardRemote, runScenario, schedule, setup, simRoot, SIM_MARKER } from '../../tools/ci/nightly-sim';

const g = (cwd: string, ...a: string[]): string => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  return spawnSync('git', a, { timeout: 60_000, cwd, encoding: 'utf8', env }).stdout.trim();
};

describe('nightly-sim', () => {
  let dir = '';
  let src = '';
  let root = '';
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-sim-test-'));
    src = join(dir, 'src');
    root = join(dir, 'sim');
    mkdirSync(src);
    g(src, 'init', '-q', '-b', 'main');
    g(src, 'config', 'user.email', 't.invalid');
    g(src, 'config', 'user.name', 't');
    for (const n of ['a', 'b', 'c']) {
      writeFileSync(join(src, `${n}.txt`), n);
      g(src, 'add', '.');
      g(src, 'commit', '-q', '-m', n);
    }
    setup(root, src);
  });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const bare = (): string => join(root, 'origin.git');
  const env = (): Record<string, string> => ({ PATH: process.env['PATH'] ?? '', HOME: process.env['HOME'] ?? '', TTE_NIGHTLY_SIM_REMOTE: bare() });

  it('guard refuses a remote equal to the real origin, or an env that does not name the scratch origin', () => {
    expect(() => { guardRemote('/x/real.git', '/x/real.git', { TTE_NIGHTLY_SIM_REMOTE: '/x/real.git' }); }).toThrow(/equals the real origin/);
    expect(() => { guardRemote(bare(), undefined, {}); }).toThrow(/TTE_NIGHTLY_SIM_REMOTE/);
    expect(() => { guardRemote(bare(), '/x/real.git', { TTE_NIGHTLY_SIM_REMOTE: bare() }); }).not.toThrow();
  });

  it('default scratch root is under the repo .scratch, and TTE_NIGHTLY_SIM_ROOT overrides', () => {
    expect(simRoot({}, '/r/repo')).toBe('/r/repo/.scratch/nightly-sim');
    expect(simRoot({ TTE_NIGHTLY_SIM_ROOT: '/x/y' }, '/r/repo')).toBe('/x/y');
  });

  it('setup writes the marker and refuses to wipe an unmarked non-empty dir, /, home, the repo root or its ancestors', () => {
    expect(existsSync(join(root, SIM_MARKER))).toBe(true);
    setup(root, src); // marked: re-setup is fine
    const foreign = join(dir, 'foreign');
    mkdirSync(foreign);
    writeFileSync(join(foreign, 'precious.txt'), 'keep');
    expect(() => { setup(foreign, src); }).toThrow(/without/);
    expect(existsSync(join(foreign, 'precious.txt'))).toBe(true);
    const empty = join(dir, 'empty');
    mkdirSync(empty);
    expect(() => { setup(empty, src); }).not.toThrow();
    for (const bad of ['/', homedir(), src, dir]) expect(() => { setup(bad, src, src); }).toThrow(/refusing/);
    expect(existsSync(join(src, 'a.txt'))).toBe(true);
  });

  it('setup leaves the scratch remote one commit behind the clone', () => {
    expect(g(root + '/clone', 'rev-list', '--count', 'origin/main..main')).toBe('1');
  });

  it('a push is refused (and the scratch remote unchanged) when the clone origin equals the source repo origin', () => {
    g(src, 'remote', 'add', 'origin', bare());
    const before = g(bare(), 'rev-parse', 'main');
    const rep = runScenario(root, 'clean', src, 'push', env());
    expect(rep.stages.find((s) => s.stage === 'push')?.verdict).toBe('broke');
    expect(rep.remoteAfter).toBe(before);
  });

  it('clean advances the scratch remote head, with every stage held', () => {
    const rep = runScenario(root, 'clean', src, undefined, env());
    expect(rep.remoteAfter).not.toBe(rep.remoteBefore);
    expect(rep.remoteAfter).toBe(g(join(root, 'clone'), 'rev-parse', 'HEAD'));
    expect(rep.stages.map((s) => `${s.stage}:${s.verdict}`)).toEqual(['precheck:held', 'push:held', 'diagnose:held', 'fix:held']);
  });

  it('red leaves the scratch remote head alone and diagnose asks for a builder', () => {
    const rep = runScenario(root, 'red', src, undefined, env());
    expect(rep.remoteAfter).toBe(rep.remoteBefore);
    expect(rep.stages.map((s) => `${s.stage}:${s.verdict}`)).toEqual(['precheck:held', 'push:held', 'diagnose:held', 'fix:held']);
    expect(rep.stages.find((s) => s.stage === 'diagnose')?.evidence).toContain('needsFix true');
  });

  it('gate-red: e2e green but the stubbed gate fails, so nothing is pushed, the night explains itself, and diagnose asks for a builder', () => {
    const clone = join(root, 'clone');
    const rep = runScenario(root, 'gate-red', src, undefined, env());
    expect(rep.remoteAfter).toBe(rep.remoteBefore);
    expect(rep.stages.map((s) => `${s.stage}:${s.verdict}`)).toEqual(['precheck:held', 'push:held', 'diagnose:held', 'fix:held']);
    expect(g(clone, 'show', '--stat', '--format=', 'HEAD')).toContain('tests/sim-injected-gate-red.mjs');
    const ps = JSON.parse(readFileSync(join(clone, '.git', 'tte-gate', 'nightly-push-status.json'), 'utf8')) as { pushed: boolean; pcGate?: unknown; blockers: string[]; gateTail: string[] };
    expect(ps.pushed).toBe(false);
    expect(ps.blockers).toContain('gate:commit failed on the tested commit');
    expect(ps.gateTail.join('\n')).toContain('sim-injected-gate-red.mjs');
    expect(existsSync(join(clone, '.git', 'tte-gate', 'nightly-push-gate.log'))).toBe(true);
    const dx = rep.stages.find((s) => s.stage === 'diagnose')?.evidence ?? '';
    expect(dx).toContain('needsFix true');
    expect(dx).toMatch(/gate lines [1-9]/);
    expect(dx).toMatch(/pc note lines [1-9]/);
    expect(ps).toMatchObject({ pcGate: { label: 'agree-red', freeze: { on: true } } });
    expect(rep.stages.find((s) => s.stage === 'fix')?.evidence).toContain('dry-run exit 0');
  });

  it('gate-red problems are reported when the blocker, gateTail or gate log is missing', () => {
    const dir2 = join(dir, 'status');
    mkdirSync(dir2);
    expect(gateRedProblems({ blockers: [], gateTail: [] }, dir2)).toHaveLength(3);
    writeFileSync(join(dir2, 'nightly-push-gate.log'), 'x');
    expect(gateRedProblems({ blockers: ['gate:commit failed on the tested commit'], gateTail: ['l'] }, dir2)).toEqual([]);
  });

  it('pc gate note problems are reported when the push status lacks the agree-red note, freeze or failing item', () => {
    expect(pcNoteProblems(undefined)).toHaveLength(3);
    expect(pcNoteProblems({ pcGate: { label: 'agree-red', freeze: { on: true }, failing: ['sim-injected-gate-red'] } })).toEqual([]);
  });

  it('schedule prints three expressions and no URL', () => {
    const s = schedule(new Date(2026, 10, 30, 12, 0));
    expect(s).toHaveLength(3);
    expect(s[0]).toMatch(/^4 12 30 11 \*/);
    expect(s.join('')).not.toMatch(/https?:|@/);
  });
});
