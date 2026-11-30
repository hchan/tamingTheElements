import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JOBS, METRICS_JOB, PC_GATE_JOB, PC_GATE_TMPL, METRICS_TMPL, render, varsFor } from '../../tools/ci/nightly-install';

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
    expect(JOBS.map((j) => `${String(j.hour)}:${String(j.minute)}`)).toEqual(['23:0', '2:0', '9:0']);
  });
  it('chains the 02:00 collect job into the fix loop', () => {
    expect(JOBS.find((j) => j.hour === 2)).toMatchObject({ script: 'tools/ci/nightly-fix.ts', subcommand: 'collect-and-fix' });
    expect(JOBS.find((j) => j.hour === 9)).toMatchObject({ script: 'tools/ci/nightly-fix.ts', subcommand: 'report' });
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
    const dry = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-install.ts', '--dry-run'], { encoding: 'utf8' });
    expect(dry.stdout).toContain('dev.tte.pc-gate-tick.plist');
  });
});
