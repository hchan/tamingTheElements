import { describe, expect, it } from 'vitest';
import { pushOutcomeBlocker, pushOutcomeOk } from '../../tools/ci/nightly-push';
import type { PushKind, PushOutcome } from '../../tools/ci/pusher';

const out = (kind: PushKind, reason: string): PushOutcome => ({ kind, reason, lease: 'none' });
const PREFIX = 'git push failed (not forced)';

describe('pushOutcomeOk', () => {
  it.each([['pushed', true], ['already-on-origin', true], ['lease-held', false], ['blocked', false], ['push-failed', false]] as const)('%s -> %s', (kind, ok) => {
    expect(pushOutcomeOk(out(kind, 'r'))).toBe(ok);
  });
});

describe('pushOutcomeBlocker', () => {
  it.each(['pushed', 'already-on-origin', 'lease-held', 'blocked'] as const)('%s is "<kind>: <reason>"', (kind) => {
    expect(pushOutcomeBlocker(out(kind, 'why'))).toBe(`${kind}: why`);
  });

  it('push-failed starts with the prefix', () => {
    expect(pushOutcomeBlocker(out('push-failed', ': rejected'))).toBe(`${PREFIX}: rejected`);
  });

  it('push-failed never repeats the prefix when the reason already has it', () => {
    const b = pushOutcomeBlocker(out('push-failed', `${PREFIX}: rejected`));
    expect(b).toBe(`${PREFIX}: rejected`);
    expect(b.split(PREFIX)).toHaveLength(2);
  });

  it('push-failed strips the prefix only at the start of the reason', () => {
    expect(pushOutcomeBlocker(out('push-failed', `x ${PREFIX}`))).toBe(`${PREFIX}x ${PREFIX}`);
  });
});
