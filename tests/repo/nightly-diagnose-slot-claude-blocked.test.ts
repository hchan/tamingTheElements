import { describe, expect, it } from 'vitest';
import { runSlot } from '../../tools/ci/nightly-diagnose-slot';
import type { FixStatus } from '../../tools/ci/nightly-fix-logic-types';

const run = (blocker: string) => {
  const alarms: string[] = [];
  runSlot({
    now: () => new Date('2026-12-14T05:00:00.000Z'),
    diagnose: () => 20,
    fix: () => 1,
    readFix: () => ({ state: 'blocked', blockers: [blocker], results: [], finishedAt: '2026-12-14T05:30:00.000Z', pushed: false }) as unknown as FixStatus,
    notify: () => undefined,
    alarm: (l) => alarms.push(l),
    mark: () => undefined,
    fixLog: '/log',
  });
  return alarms;
};

describe('05:00 slot alarms when claude cannot start', () => {
  it('managed-settings blocker writes the claude-blocked alarm', () => {
    const a = run('claude blocked by managed settings (forceLoginOrgUUID needs a first-party login, the nightly env uses an apiKeyHelper): remove apiKeyHelper');
    expect(a).toHaveLength(1);
    expect(a[0]).toContain('nightly RED stage=nightly-fix claude-blocked: claude blocked by managed settings');
    expect(a[0]).toMatch(/OWNER DECISION \(claude-env\)$/);
  });
  it('not authenticated blocker writes it too', () => {
    expect(run('claude not authenticated in the nightly env: x')[0]).toContain('claude-blocked: claude not authenticated');
  });
  it('another blocker writes no claude-blocked alarm', () => {
    expect(run('spend cap reached').filter((l) => l.includes('claude-blocked'))).toEqual([]);
  });
});
