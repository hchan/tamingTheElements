import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkLoaded, DETECT_JOB, DETECT_TMPL, DISK_GUARD_JOB, DISK_GUARD_TMPL, JOBS, plannedJobs, render, templateFor, varsFor } from '../../tools/ci/nightly-install';

const labels = plannedJobs([]).map((j) => j.label);
const listOf = (ls: readonly string[]): string => `PID\tStatus\tLabel\n${ls.map((l, i) => `${i ? '-' : '123'}\t0\t${l}`).join('\n')}\n`;

describe('nightly:install --check', () => {
  it('exits 3 and prints a RED line for a defined job that is not loaded', () => {
    let out = '';
    const code = checkLoaded(labels, () => listOf(labels.filter((l) => l !== 'dev.tte.redmain-fix-tick')), (s) => (out += s));
    expect(code).toBe(3);
    expect(out).toContain('RED nightly-install: dev.tte.redmain-fix-tick not loaded\n');
    expect(out).not.toContain('dev.tte.pc-gate-tick');
  });
  it('exits 3 and prints a RED stale line when the installed plist differs or is missing', () => {
    let out = '';
    const plist = { expected: (l: string) => `plist ${l}`, installed: (l: string) => (l === 'dev.tte.disk-guard' ? 'old' : l === 'dev.tte.pc-gate-tick' ? undefined : `plist ${l}`) };
    expect(checkLoaded(labels, () => listOf(labels), (s) => (out += s), plist)).toBe(3);
    expect(out).toContain('RED nightly-install: dev.tte.disk-guard stale\n');
    expect(out).toContain('RED nightly-install: dev.tte.pc-gate-tick stale\n');
    expect(out.match(/^RED /gm)).toHaveLength(2);
  });
  it('exits 0 when every defined job is loaded', () => {
    let out = '';
    expect(checkLoaded(labels, () => listOf(labels), (s) => (out += s))).toBe(0);
    expect(out).not.toContain('RED');
  });
  it('renders the disk-guard job with every placeholder filled', () => {
    expect(labels).toContain('dev.tte.disk-guard');
    const text = render(readFileSync(DISK_GUARD_TMPL, 'utf8'), varsFor(DISK_GUARD_JOB, { repo: '/r', corepack: '/c', path: '/p', home: '/h', log: '/l' }));
    expect(text).toContain('<string>dev.tte.disk-guard</string>');
    expect(text).toContain('/r/tools/ci/disk-guard-90pct.sh');
  });
});

describe('nightly:install --check PATH normalisation', () => {
  const mk = (path: string, label = 'dev.tte.x', hour = '2'): string =>
    `<dict>\n<key>Label</key>\n<string>${label}</string>\n<key>StartCalendarInterval</key>\n<dict><key>Hour</key><integer>${hour}</integer></dict>\n<key>EnvironmentVariables</key>\n<dict>\n    <key>PATH</key>\n    <string>${path}</string>\n    <key>HOME</key>\n    <string>/h</string>\n</dict>\n</dict>`;
  const run = (installed: string, expected: string): number =>
    checkLoaded(['dev.tte.x'], () => listOf(['dev.tte.x']), () => undefined, { installed: () => installed, expected: () => expected });
  it('does not flag plists that differ only in the PATH value', () => {
    expect(run(mk('/a:/b'), mk('/c:/d:/e'))).toBe(0);
  });
  it('still flags a differing Label or schedule', () => {
    expect(run(mk('/a'), mk('/a', 'dev.tte.y'))).toBe(3);
    expect(run(mk('/a'), mk('/b', 'dev.tte.x', '3'))).toBe(3);
  });
});

describe('detect-tick launchd job', () => {
  it('is a planned default job and renders through tte-run.sh with the detect-tick beat label', () => {
    expect(labels).toContain('dev.tte.detect-tick');
    expect(JOBS).not.toContain(DETECT_JOB);
    const text = render(readFileSync(DETECT_TMPL, 'utf8'), varsFor(DETECT_JOB, { repo: '/r', corepack: '/c/corepack', path: '/a', home: '/h', log: '/l.log' }));
    expect(text).not.toMatch(/\{\{/);
    expect(text).toContain('<string>/r/tools/ci/launchd/tte-run.sh</string>');
    expect(text).toContain('<string>detect-tick</string>');
    expect(text).toContain('<string>tools/ci/detect-tick.ts</string>');
    expect(text).toContain('<integer>300</integer>');
    expect(text).not.toContain('Hour');
  });
  it('--check flags it RED when not loaded', () => {
    let out = '';
    const code = checkLoaded(labels, () => listOf(labels.filter((l) => l !== 'dev.tte.detect-tick')), (s) => (out += s));
    expect(code).toBe(3);
    expect(out).toContain('RED nightly-install: dev.tte.detect-tick not loaded\n');
  });
  it('picks its own template', () => {
    expect(templateFor(DETECT_JOB, { nightly: 'n', metrics: 'm', pcGate: 'p', disk: 'd', detect: 'x' })).toBe('x');
  });
});
