import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { PUSH_DEADLINE_JOB, plannedJobs, varsFor } from '../../tools/ci/nightly-install';

describe('push-deadline-tick LaunchAgent', () => {
  it('is in the default install set', () => { expect(plannedJobs([])).toContain(PUSH_DEADLINE_JOB); });
  it('renders every 20 min with a 5400 s timeout', () => {
    const v = varsFor(PUSH_DEADLINE_JOB, { repo: '/r', corepack: '/c', path: '/p', home: '/h', log: '/l' });
    expect(v['INTERVAL']).toBe('1200');
    expect(v['TIMEOUT']).toBe('5400');
    expect(v['SCRIPT']).toBe('tools/ci/push-deadline.ts');
  });
  it('--dry-run lists the job', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-install.ts', '--dry-run'], { encoding: 'utf8', timeout: 60_000 });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('dev.tte.push-deadline-tick.plist');
    expect(r.stdout).toContain('<integer>1200</integer>');
    expect(r.stdout).toContain('<string>5400</string>');
    expect(r.stdout).toContain('tools/ci/push-deadline.ts');
  });
});
