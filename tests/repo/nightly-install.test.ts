import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diagnoseLine, logPathFromPlist, notifyFile, runSlot, stoppedLoopExit } from '../../tools/ci/nightly-diagnose-slot';
import type { FixStatus } from '../../tools/ci/nightly-fix-logic-types';
import { JOBS, METRICS_JOB, PUSH_SLOT_JOBS, PUSH_SLOT_TMPL, PC_GATE_JOB, PC_GATE_TMPL, REDMAIN_JOB, METRICS_TMPL, render, varsFor } from '../../tools/ci/nightly-install';

const tmpl = readFileSync('tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl', 'utf8');

describe('nightly launchd template', () => {
  it('has no host, user path, home, IP or key (placeholders only)', () => {
    expect(tmpl).not.toMatch(/\/Users\/|\/home\/|\/opt\/|\/usr\/|\.ssh|id_(?:rsa|ed25519)|\.pem|\b\d{1,3}(?:\.\d{1,3}){3}\b|@/);
    expect(tmpl).toContain('{{REPO}}');
    expect(tmpl).toContain('{{COREPACK}}');
  });
  it('abandons the process group so the detached watcher outlives the submit job', () => {
    expect(tmpl).toMatch(/<key>AbandonProcessGroup<\/key>\s*<true\/>/);
  });

  it('renders both jobs with every placeholder filled and XML escaped', () => {
    for (const job of JOBS) {
      const text = render(tmpl, varsFor(job, { repo: '/r', corepack: '/c/corepack', path: '/a:/b&c', home: '/h', log: '/l.log' }));
      expect(text).toContain(`<string>${job.subcommand}</string>`);
      expect(text).toContain(`<string>${job.script}</string>`);
      expect(text).toContain(`<integer>${String(job.hour)}</integer>`);
      expect(text).toContain('/b&amp;c');
      expect(text).not.toMatch(/\{\{/);
    }
    expect(JOBS.map((j) => `${String(j.hour)}:${String(j.minute)}`)).toEqual(['23:0', '2:0', '5:0', '9:0']);
  });
  it('chains the 02:00 collect job into the fix loop', () => {
    expect(JOBS.find((j) => j.hour === 2)).toMatchObject({ script: 'tools/ci/nightly-fix.ts', subcommand: 'collect-and-fix' });
    expect(JOBS.find((j) => j.hour === 9)).toMatchObject({ script: 'tools/ci/nightly-fix.ts', subcommand: 'report' });
  });
  it('keeps the diagnose slot in the default JOBS (decided default, not opt-in)', () => {
    expect(JOBS.some((j) => j.label === 'dev.tte.nightly-diagnose')).toBe(true);
  });
  it('derives the fix log from the plist StandardOutPath and names the stopped-loop exit', () => {
    expect(logPathFromPlist('<key>StandardOutPath</key>\n  <string>/l/a&amp;b.log</string>', '/d')).toBe('/l/a&b.log');
    expect(logPathFromPlist(undefined, '/d')).toBe('/d');
    expect(logPathFromPlist('<plist/>', '/d')).toBe('/d');
    expect([stoppedLoopExit(null), stoppedLoopExit(0), stoppedLoopExit(3)]).toEqual([1, 1, 3]);
  });
  it('has a 05:00 diagnose slot that logs to the notify file', () => {
    expect(JOBS.find((j) => j.hour === 5)).toMatchObject({ script: 'tools/ci/nightly-diagnose-slot.ts', subcommand: 'diagnose', minute: 0 });
    expect(notifyFile({ TTE_GATE_NOTIFY_FILE: '/n.log' }, '/h')).toBe('/n.log');
    expect(notifyFile({}, '/h')).toBe('/h/claudetmp/nightly-diagnose.log');
    expect(diagnoseLine(20, 'T')).toContain('NEEDS BUILDER BRIEF');
    expect(diagnoseLine(21, 'T')).toContain('already marked');
    expect(diagnoseLine(0, 'T')).toContain('ok');
    expect(diagnoseLine(1, 'T')).toContain('exit 1');
  });
  describe('05:00 slot starts the fix loop itself on a red', () => {
    const mk = (diag: number, fx: Partial<FixStatus> | undefined) => {
      const calls: string[] = [];
      const lines: string[] = [];
      const marks: Record<string, unknown>[] = [];
      const code = runSlot({
        now: () => new Date('2026-12-01T05:00:00.000Z'),
        diagnose: () => diag,
        fix: () => (calls.push('fix'), fx?.pushed ? 0 : 1),
        readFix: () => (fx ? ({ schema: 1, state: 'needs-human', sha: 'abc', finishedAt: '2026-12-01T06:00:00.000Z', pushed: false, results: [], blockers: [], ...fx }) : undefined),
        notify: (l) => lines.push(l),
        mark: (s) => marks.push(s),
        fixLog: '/log',
      });
      return { calls, lines, marks, code };
    };
    it('runs the fix loop on exit 20, then notifies and marks when it stops red', () => {
      const r = mk(20, { results: [{ file: 'a.spec.ts', title: 't', outcome: 'needs-human', rounds: 2, reason: 'no progress' }], blockers: ['hard stop'] });
      expect(r.calls).toEqual(['fix']);
      expect(r.code).toBe(1);
      expect(r.lines.at(-1)).toMatch(/FIX LOOP STOPPED.*a\.spec\.ts "t".*no progress.*hard stop.*log \/log/);
      expect(r.marks[0]).toMatchObject({ resolved: false, diagnoseExit: 20, state: 'needs-human' });
    });
    it('reports green when the loop pushed', () => {
      const r = mk(20, { pushed: true, state: 'fixed-pushed' });
      expect(r.code).toBe(0);
      expect(r.lines.at(-1)).toContain('GREEN');
      expect(r.marks[0]).toMatchObject({ resolved: true });
    });
    it('an old fix status does not count as tonight', () => {
      const r = mk(20, { pushed: true, finishedAt: '2026-12-01T01:00:00.000Z' });
      expect(r.code).not.toBe(0);
      expect(r.marks[0]).toMatchObject({ resolved: false, state: 'no-status' });
    });
    it('runs the fix loop exactly once on exit 21 (marker set by an earlier tick)', () => {
      const r = mk(21, { pushed: true, state: 'fixed-pushed' });
      expect(r.calls).toEqual(['fix']);
      expect(r.code).toBe(0);
      expect(r.marks[0]).toMatchObject({ diagnoseExit: 21, resolved: true });
    });
    it('does not start the loop on diagnose exit 0', () => {
      const r = mk(0, undefined);
      expect(r.calls).toEqual([]);
      expect(r.marks).toEqual([]);
    });
  });
  it('throws on an unfilled placeholder', () => {
    expect(() => render('{{NOPE}}', {})).toThrow(/unfilled/);
  });
  it('metrics sampler plist is an opt-in 300 s interval job without an Hour key', () => {
    const m = readFileSync(METRICS_TMPL, 'utf8');
    const text = render(m, varsFor(METRICS_JOB, { repo: '/r', corepack: '/c/corepack', path: '/a', home: '/h', log: '/l.log' }));
    expect(text).toContain('<key>StartInterval</key>\n  <integer>300</integer>');
    expect(text).not.toMatch(/Hour|StartCalendarInterval/);
    expect(text).toContain('<string>sample</string>');
    expect(JOBS).not.toContain(METRICS_JOB);
    expect(m).not.toMatch(/\/Users\/|\.ssh|\b\d{1,3}(?:\.\d{1,3}){3}\b|@/);
  });
  it('pc-gate tick plist is a 300 s interval job without an Hour key, and is installed by default', () => {
    const m = readFileSync(PC_GATE_TMPL, 'utf8');
    const text = render(m, varsFor(PC_GATE_JOB, { repo: '/r', corepack: '/c/corepack', path: '/a', home: '/h', log: '/l.log' }));
    expect(PC_GATE_JOB.label).toBe('dev.tte.pc-gate-tick');
    expect(text).toContain('<key>StartInterval</key>\n  <integer>300</integer>');
    expect(text).not.toMatch(/Hour|StartCalendarInterval/);
    expect(text).toContain('<string>tools/ci/pc-gate.ts</string>');
    expect(text).toContain('<string>tick</string>');
    expect(JOBS).not.toContain(PC_GATE_JOB);
    expect(m).not.toMatch(/\/Users\/|\.ssh|\b\d{1,3}(?:\.\d{1,3}){3}\b|@/);
    const dry = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-install.ts', '--dry-run'], { timeout: 120_000, encoding: 'utf8' });
    expect(dry.stdout).toContain('dev.tte.pc-gate-tick.plist');
  });
  it('redmain fix tick is a 600 s interval job without an Hour key, installed by default', () => {
    const text = render(readFileSync(PC_GATE_TMPL, 'utf8'), varsFor(REDMAIN_JOB, { repo: '/r', corepack: '/c/corepack', path: '/a', home: '/h', log: '/l.log' }));
    expect(REDMAIN_JOB.label).toBe('dev.tte.redmain-fix-tick');
    expect(text).toContain('<key>StartInterval</key>\n  <integer>600</integer>');
    expect(text).not.toMatch(/Hour|StartCalendarInterval/);
    expect(text).toContain('<string>tools/ci/redmain-fix.ts</string>');
    expect(text).toContain('<string>tick</string>');
    expect(JOBS).not.toContain(REDMAIN_JOB);
    const dry = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-install.ts', '--dry-run'], { timeout: 120_000, encoding: 'utf8' });
    expect(dry.stdout).toContain('dev.tte.redmain-fix-tick.plist');
  });
  it('push slot 23:00 is a calendar job running push-slot.ts --slot 23, kept out of JOBS, installed by default', () => {
    const job = PUSH_SLOT_JOBS[0];
    expect(job).toMatchObject({ label: 'dev.tte.nightly-push-2300', script: 'tools/ci/push-slot.ts', hour: 23, minute: 0, args: ['--slot', '23'] });
    const m = readFileSync(PUSH_SLOT_TMPL, 'utf8');
    expect(m).not.toMatch(/\/Users\/|\.ssh|\b\d{1,3}(?:\.\d{1,3}){3}\b|@/);
    const text = render(m, varsFor(job as (typeof PUSH_SLOT_JOBS)[number], { repo: '/r', corepack: '/c/corepack', path: '/a', home: '/h', log: '/l.log' }));
    expect(text).toContain('<string>tools/ci/push-slot.ts</string>');
    expect(text).toMatch(/<string>--slot<\/string>\s*<string>23<\/string>/);
    expect(text).toMatch(/<key>Hour<\/key>\s*<integer>23<\/integer>\s*<key>Minute<\/key>\s*<integer>0<\/integer>/);
    expect(JOBS).not.toContain(job);
    const dry = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-install.ts', '--dry-run'], { timeout: 120_000, encoding: 'utf8' });
    expect(dry.stdout).toContain('dev.tte.nightly-push-2300.plist');
    expect(dry.stdout).toContain('/Library/Logs/dev.tte.nightly-push-2300.log');
  });
});

describe('tools/ci/nightly-install.ts argv', () => {
  it('exits 2 with a usage line on an unknown flag', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-install.ts', '--dry-run', '--foo'], { timeout: 120_000, encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/);
  });
});
