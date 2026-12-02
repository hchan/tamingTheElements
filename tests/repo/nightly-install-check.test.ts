import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkLoaded, DISK_GUARD_JOB, DISK_GUARD_TMPL, plannedJobs, render, varsFor } from '../../tools/ci/nightly-install';

const labels = plannedJobs([]).map((j) => j.label);
const listOf = (ls: readonly string[]): string => `PID\tStatus\tLabel\n${ls.map((l, i) => `${i ? '-' : '123'}\t0\t${l}`).join('\n')}\n`;

describe('nightly:install --check', () => {
  it('exits 2 and names a defined job that is not loaded', () => {
    let out = '';
    const code = checkLoaded(labels, () => listOf(labels.filter((l) => l !== 'dev.tte.redmain-fix-tick')), (s) => (out += s));
    expect(code).toBe(2);
    expect(out).toContain('not loaded: dev.tte.redmain-fix-tick');
    expect(out).not.toContain('not loaded: dev.tte.pc-gate-tick');
  });
  it('exits 0 when every defined job is loaded', () => {
    let out = '';
    expect(checkLoaded(labels, () => listOf(labels), (s) => (out += s))).toBe(0);
    expect(out).not.toContain('not loaded');
  });
  it('renders the disk-guard job with every placeholder filled', () => {
    expect(labels).toContain('dev.tte.disk-guard');
    const text = render(readFileSync(DISK_GUARD_TMPL, 'utf8'), varsFor(DISK_GUARD_JOB, { repo: '/r', corepack: '/c', path: '/p', home: '/h', log: '/l' }));
    expect(text).toContain('<string>dev.tte.disk-guard</string>');
    expect(text).toContain('/r/tools/ci/disk-guard-90pct.sh');
  });
});
