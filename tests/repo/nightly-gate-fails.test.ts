import { describe, expect, it } from 'vitest';
import { gateFails, GATE_FAILS_MAX } from '../../tools/ci/nightly-gate-fails';
import { describePush, type PushStatus } from '../../tools/ci/nightly-push-status';

const ESC = String.fromCharCode(27);
const red = (s: string): string => `${ESC}[31m${s}${ESC}[39m`;

/** Synthetic gate output: 4 failures up front, then well over 40 lines of unrelated output. */
function output(): string {
  const fails = [
    ` ${red('FAIL')}  src/core/agents/scripted-ai/index.test.ts > scripted ai > plays a match`,
    `Error: Test timed out in 240000ms.`,
    ` ❯ src/core/agents/scripted-ai/index.test.ts:62:3`,
    ` ${red('FAIL')}  src/core/sim/systems/arcade/super-timing.test.ts > super timing > fires`,
    ` ❯ src/core/sim/systems/arcade/super-timing.test.ts:55:3`,
    ` FAIL  src/core/third.test.ts > third`,
    ` FAIL  src/core/fourth.test.ts > fourth`,
    ` FAIL  src/core/fourth.test.ts > fourth`,
  ];
  const noise = Array.from({ length: 60 }, (_, i) => `  noise line ${String(i)}`);
  return [...fails, ...noise, ' Test Files  3 failed'].join('\n');
}

describe('gateFails', () => {
  it('names every failing test even when they are outside the last 40 lines', () => {
    const o = output();
    expect(o.split('\n').slice(-40).join('\n')).not.toContain('scripted-ai');
    const f = gateFails(o);
    expect(f).toContain('FAIL src/core/agents/scripted-ai/index.test.ts > scripted ai > plays a match');
    expect(f).toContain('src/core/sim/systems/arcade/super-timing.test.ts:55:3');
    expect(f.filter((l) => l.startsWith('FAIL '))).toHaveLength(4);
    expect(f.join('\n')).not.toContain(ESC);
  });
  it('caps the list', () => {
    const many = Array.from({ length: 100 }, (_, i) => ` FAIL  a/t${String(i)}.test.ts`).join('\n');
    expect(gateFails(many)).toHaveLength(GATE_FAILS_MAX);
  });
  it('is empty for a green output', () => { expect(gateFails('all good\n')).toEqual([]); });
});

describe('describePush with gateFails', () => {
  it('prints every recorded failing test', () => {
    const s: PushStatus = { schema: 1, verdict: 'new-red', sha: 'abcdef1234', pushed: false, blockers: ['b'], gateFails: ['FAIL a.test.ts > x', 'a.test.ts:9:1'], finishedAt: '2026-12-23T04:00:00.000Z' } as PushStatus;
    const out = describePush(s).join('\n');
    expect(out).toContain('2 failing test line(s)');
    expect(out).toContain('FAIL a.test.ts > x');
  });
});
