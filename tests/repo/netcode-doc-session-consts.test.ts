import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const doc = read('docs/NETCODE.md');
const session = read('src/core/net/session.ts');
const types = read('src/core/net/session-types.ts');
const packet = read('src/core/net/packet.ts');
const hashLog = read('src/core/net/hash-log.ts');

/** First capture group of `re` in `src` as a number; fails loudly when the code shape changes. */
function num(src: string, re: RegExp): number {
  const m = re.exec(src);
  if (m === null) throw new Error(`pattern not found: ${String(re)}`);
  return Number(m[1]);
}

describe('docs/NETCODE.md states the session defaults the code uses', () => {
  it('input delay 2, adaptive to at most 4', () => {
    expect(num(session, /opts\.inputDelay \?\? (\d+)/)).toBe(2);
    expect(num(session, /opts\.maxInputDelay \?\? (\d+)/)).toBe(4);
    expect(doc).toContain('(2, raised one step at a time to at most 4');
    expect(doc).toContain('- [x] Input delay 2, adaptive to 4');
  });

  it('64 inputs and 4 hashes per packet', () => {
    expect(num(packet, /MAX_INPUTS_PER_PACKET = (\d+)/)).toBe(64);
    expect(num(packet, /MAX_HASHES_PER_PACKET = (\d+)/)).toBe(4);
    expect(doc).toContain('(up to 64)');
    expect(doc).toContain('the last 4 state hashes');
  });

  it('hash interval 50, timeouts 250 and 1500, history 64', () => {
    expect(num(session, /opts\.hashInterval \?\? (\d+)/)).toBe(50);
    expect(num(types, /DEFAULT_TIMEOUT_TICKS = (\d+)/)).toBe(250);
    expect(num(types, /DEFAULT_PAUSE_TIMEOUT_TICKS = (\d+)/)).toBe(1500);
    expect(num(hashLog, /HASH_HISTORY = (\d+)/)).toBe(64);
    expect(doc).toContain('`hashInterval` ticks (50)');
    expect(doc).toContain('`timeoutTicks` (250 = 5 s)');
    expect(doc).toContain('`pauseTimeoutTicks` (1500 = 30 s)');
    expect(doc).toContain('hash history keeps the last 64 ticks');
  });

  it('snapshot ring depth is window + 2', () => {
    expect(session).toMatch(/new SnapshotRing\(this\.world\.state, this\.rbWindow \+ 2\)/);
    expect(doc).toContain('`SnapshotRing` (depth window + 2)');
  });

  it('a Command is a 4-byte u32 on the wire, and real network code exists', () => {
    expect(packet).toContain('4 * n');
    expect(doc).not.toContain('2-byte');
    expect(doc).toContain('4-byte');
    expect(doc).not.toContain('No real network code exists yet');
  });
});
