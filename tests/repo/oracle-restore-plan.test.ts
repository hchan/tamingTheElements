import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { restorePlan } from '../../tools/oracle/restore-plan';

describe('restorePlan', () => {
  it('excludes the credentials file from the tar extraction', () => {
    const { tarArgs } = restorePlan({}, '/repo');
    const i = tarArgs.indexOf('--exclude');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(tarArgs[i + 1]).toBe('war/WEB-INF/user.properties');
  });

  it('archives only war from the legacy tag', () => {
    expect(restorePlan({}, '/repo').archiveArgs).toEqual(['archive', '--format=tar', 'legacy-crafty-1.0', 'war']);
  });

  it('defaults the out dir to <root>/.oracle', () => {
    const plan = restorePlan({}, '/repo');
    expect(plan.out).toBe(resolve('/repo', '.oracle'));
    expect(plan.tarArgs.slice(-2)).toEqual(['-C', plan.out]);
  });

  it('honours TTE_ORACLE_DIR', () => {
    const plan = restorePlan({ TTE_ORACLE_DIR: '/elsewhere' }, '/repo');
    expect(plan.out).toBe('/elsewhere');
    expect(plan.tarArgs.slice(-2)).toEqual(['-C', '/elsewhere']);
  });
});
