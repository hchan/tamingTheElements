import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { caseARerunAllowed, caseAMarkerPath, caseAUsedTonight, readPcStatus, writeCaseAMarker, MARKER_TTL_MS } from '../../tools/ci/nightly-case-a';
import type { FixDeps } from '../../tools/ci/nightly-fix-types';
import { pushCleanNight, pushStatusPath } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
const OTHER = 'd'.repeat(40);

describe('caseARerunAllowed (pure)', () => {
  const base = { tested: SHA, precheck: 'red' as const, pc: { sha: SHA, state: 'pass', lastGreenSha: SHA }, rerunUsedTonight: false };
  it('Mac red + PC green on the same sha: one re-run allowed', () => {
    expect(caseARerunAllowed(base)).toBe(true);
    expect(caseARerunAllowed({ ...base, pc: { sha: OTHER, state: 'red', lastGreenSha: SHA } })).toBe(true);
  });
  it('PC green on a different sha, PC red, or no PC verdict: no re-run', () => {
    expect(caseARerunAllowed({ ...base, pc: { sha: OTHER, state: 'pass', lastGreenSha: OTHER } })).toBe(false);
    expect(caseARerunAllowed({ ...base, pc: { sha: SHA, state: 'red', lastGreenSha: OTHER } })).toBe(false);
    expect(caseARerunAllowed({ ...base, pc: {} })).toBe(false);
  });
  it('re-run already used tonight: no re-run', () => {
    expect(caseARerunAllowed({ ...base, rerunUsedTonight: true })).toBe(false);
  });
  it('precheck not red: nothing to re-run', () => {
    expect(caseARerunAllowed({ ...base, precheck: 'green' })).toBe(false);
    expect(caseARerunAllowed({ ...base, precheck: 'none' })).toBe(false);
  });
});

describe('02:00 push with a red precheck', () => {
  let dir: string;
  let sd: string;
  let out: string;
  let calls: string[];
  let gateCode: number;
  const NOW = new Date(2026, 11, 1, 2, 0, 0);
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-case-a-push-'));
    sd = join(dir, 'gate');
    mkdirSync(sd, { recursive: true });
    writeFileSync(join(sd, 'nightly-precheck.json'), JSON.stringify({ schema: 1, finishedAt: 't', sha: SHA, pass: false, tail: ['FAIL x'] }));
    out = '';
    calls = [];
    gateCode = 0;
  });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const deps = (): FixDeps => ({
    env: {},
    repo: dir,
    statusDir: sd,
    now: () => NOW,
    sleep: () => undefined,
    out: (s) => {
      out += s;
    },
    err: () => undefined,
    run: (cmd, args) => {
      const line = `${cmd} ${args.join(' ')}`;
      calls.push(line);
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
      if (line.includes('gate:commit')) return ok('', gateCode);
      if (line === `git merge-base --is-ancestor ${SHA} origin/main`) return ok('', 1);
      if (line === 'git rev-parse main') return ok(`${SHA}\n`);
      if (line === `git rev-list --count origin/main..${SHA}`) return ok('2\n');
      return ok();
    },
  });
  const night = () => finishStatus(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 30, 23, 0, 0).toISOString()), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
  const run = (): number => pushCleanNight(deps(), night(), NOW.getTime());
  const pc = (sha: string): void => { writeFileSync(join(sd, 'pc-gate-status.json'), JSON.stringify({ sha, state: 'pass', lastGreenSha: sha })); };
  const gateRuns = (): number => calls.filter((c) => c.includes('gate:commit')).length;
  const pushed = (): boolean => (JSON.parse(readFileSync(pushStatusPath(sd), 'utf8')) as { pushed: boolean }).pushed;

  it('no PC verdict: the red precheck stays final (no re-run)', () => {
    run();
    expect(gateRuns()).toBe(0);
    expect(pushed()).toBe(false);
  });
  it('PC green on a different sha: no re-run', () => {
    pc(OTHER);
    run();
    expect(gateRuns()).toBe(0);
    expect(existsSync(caseAMarkerPath(sd))).toBe(false);
  });
  it('PC green on the same sha: one clean-install re-run on the Mac, recorded', () => {
    pc(SHA);
    run();
    expect(gateRuns()).toBe(1);
    expect(calls.some((c) => c.includes('install --frozen-lockfile'))).toBe(true);
    expect(caseAUsedTonight(sd, NOW)).toBe(true);
    expect(out).toContain('one guarded gate:commit re-run');
  });
  it('re-run already used tonight: no second re-run', () => {
    pc(SHA);
    writeCaseAMarker(sd, SHA, new Date(2026, 11, 1, 1, 0, 0));
    run();
    expect(gateRuns()).toBe(0);
    expect(pushed()).toBe(false);
  });
  it('marker cannot be written: fail closed, no re-run', () => {
    pc(SHA);
    mkdirSync(caseAMarkerPath(sd));
    run();
    expect(gateRuns()).toBe(0);
    expect(pushed()).toBe(false);
  });
  it('re-run red: nothing is pushed', () => {
    pc(SHA);
    gateCode = 1;
    run();
    expect(gateRuns()).toBe(1);
    expect(pushed()).toBe(false);
    expect(calls.some((c) => c.startsWith('git push'))).toBe(false);
  });
});

describe('marker and PC status files', () => {
  let dir: string;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-case-a-files-'));
  });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  it('marker counts for one night only', () => {
    const t = new Date(2026, 11, 1, 2, 0, 0);
    expect(caseAUsedTonight(dir, t)).toBe(false);
    writeCaseAMarker(dir, SHA, t);
    expect(caseAUsedTonight(dir, new Date(t.getTime() + 60_000))).toBe(true);
    expect(caseAUsedTonight(dir, new Date(t.getTime() + MARKER_TTL_MS + 1))).toBe(false);
  });
  it('PC status is read tolerantly', () => {
    expect(readPcStatus(dir)).toEqual({});
    writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ sha: SHA, state: 'pass', lastGreenSha: SHA }));
    expect(readPcStatus(dir)).toEqual({ sha: SHA, state: 'pass', lastGreenSha: SHA });
    writeFileSync(join(dir, 'pc-gate-status.json'), '{nope');
    expect(readPcStatus(dir)).toEqual({});
  });
});
