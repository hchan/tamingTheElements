import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkLoaded, DISK_GUARD_JOB, DISK_GUARD_TMPL, plannedJobs, render, varsFor } from '../../tools/ci/nightly-install';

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
