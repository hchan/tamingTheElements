import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { existsInRepo } from './helpers/repo-files';

/** Factual claims in docs/multiplayer-design.md, docs/online-live-lobby-runbook.md and docs/webrtc-plan.md match the code (source-text based). */
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const num = (src: string, name: string): number => {
  const m = new RegExp(`const ${name}\\s*(?::[^=]+)?=\\s*([0-9_]+)`).exec(src);
  if (!m) throw new Error(`constant ${name} not found`);
  return Number((m[1] ?? '').replaceAll('_', ''));
};
const design = read('docs/MULTIPLAYER-DESIGN.md');
const runbook = read('docs/ONLINE-LIVE-LOBBY-RUNBOOK.md');
const plan = read('docs/WEBRTC-PLAN.md');

describe('docs/multiplayer-design.md claims', () => {
  it('the paths it names exist', () => {
    const paths = ['src/core/net', 'src/core/relay', 'src/game/net/ws', 'src/game/net/relay.ts', 'src/testing/net/online-measure.ts', 'tools/online-measure.ts', 'packages/relay', 'tools/relay-package', 'src/core/net/transport.ts', 'src/core/relay/rooms-rules.ts', 'tests/repo/relay-package.test.ts', 'tests/repo/room-code-rules-drift.test.ts'];
    for (const p of paths) {
      expect(design, p).toContain(p);
      expect(existsSync(resolve(root, p)), p).toBe(true);
    }
  });
  it('room rules: alphabet, length, life and cap match rooms-rules.ts', () => {
    const src = read('src/core/relay/rooms-rules.ts');
    expect(src).toContain("'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'");
    expect(design).toContain('ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
    expect(num(src, 'CODE_LENGTH')).toBe(6);
    expect(src).toContain('ROOM_TTL_MS = 10 * 60_000');
    expect(num(src, 'MAX_ROOMS')).toBe(2000);
    expect(design).toMatch(/6 characters[^.]*life 10 minutes, at most 2000/s);
  });
  it('lockstep numbers: inputs and hashes per packet, timeouts, rollback window, hash interval', () => {
    const packet = read('src/core/net/packet.ts');
    const types = read('src/core/net/session-types.ts');
    expect(num(packet, 'MAX_INPUTS_PER_PACKET')).toBe(64);
    expect(num(packet, 'MAX_HASHES_PER_PACKET')).toBe(4);
    expect(num(types, 'DEFAULT_TIMEOUT_TICKS')).toBe(250);
    expect(num(types, 'DEFAULT_PAUSE_TIMEOUT_TICKS')).toBe(1500);
    expect(num(read('src/core/net/limits.ts'), 'ROLLBACK_WINDOW')).toBe(8);
    expect(num(read('src/core/replay/format.ts'), 'HASH_INTERVAL')).toBe(50);
    expect(design).toContain('timeoutTicks` 250');
    expect(design).toContain('rollback window 8');
    expect(design).toContain('up to 64');
  });
  it('reorder buffer constants: 8 held frames, 40 ms skip, 512 lead cap', () => {
    const c = read('src/core/relay/constants.ts');
    expect(num(c, 'REORDER_HOLD_MAX')).toBe(8);
    expect(num(c, 'REORDER_SKIP_MS')).toBe(40);
    expect(num(c, 'REORDER_LEAD_MAX')).toBe(512);
    expect(design).toContain('hold at most 8 frames, skip after 40 ms');
  });
  it('resting: 60 s close, close code 4011 from 4000 + resting (0x000b), no ERROR frame', () => {
    const c = read('src/core/relay/constants.ts');
    expect(num(c, 'RESTING_CLOSE_MS')).toBe(60_000);
    expect(c).toMatch(/resting:\s*0x000b/);
    expect(c).toContain('4000 + (code & 0xff)');
    expect(design).toContain('closed with 4011 and no ERROR frame');
    expect(read('src/core/relay/core-session.ts')).toContain('without an ERROR frame');
  });
  it('the client transport queues at most 256 inbound packets', () => {
    expect(num(read('src/game/net/ws/transport.ts'), 'MAX_QUEUED')).toBe(256);
    expect(design).toContain('cap 256');
  });
});

describe('docs/online-live-lobby-runbook.md claims', () => {
  it('names the 150 frames/s grant and the 12-run lobby pass from the live-match constants', () => {
    const c = read('tools/live-match-constants.ts');
    expect(num(c, 'GRANT_FRAMES_PER_SEC')).toBe(150);
    expect(num(c, 'LOBBY_PASS_RUNS')).toBe(12);
    expect(num(c, 'LOBBY_SMOKE_FRAMES_PER_RUN')).toBe(4);
    expect(runbook).toContain('at most 150 client-sent frames/s');
    expect(runbook).toContain('12 runs');
  });
  it('the command, flags, env variable and OK line it documents exist', () => {
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
    expect(scripts['online:live-match']).toContain('tools/live-match.ts');
    const tool = read('tools/live-match.ts');
    for (const f of ['--lobby', '--lobby-join', '--trace', 'TTE_RELAY_URL']) {
      expect(runbook, f).toContain(f);
      expect(tool, f).toContain(f);
    }
    expect(tool).toContain('lobby-join: ${r.ok');
    expect(runbook).toContain('lobby-join: OK (2 frames sent)');
  });
});

describe('docs/webrtc-plan.md claims', () => {
  it('is marked retired; the net/ rows it calls live exist and tools/signal-relay is gone', () => {
    expect(plan).toContain('**Retired (2026-11-19');
    for (const p of ['src/core/net/session.ts', 'src/core/net/handshake.ts', 'src/core/net/control.ts', 'src/testing/net']) expect(existsSync(resolve(root, p)), p).toBe(true);
    expect(existsInRepo(root, 'tools/signal-relay')).toBe(false);
  });
  it('rollback is the Arena default and ?ff=lockstep opts out', () => {
    expect(plan).toContain('?ff=lockstep');
    expect(plan).not.toContain('?ff=rollback');
    expect(read('src/game/platform/flags.ts')).toContain('?ff=lockstep');
    expect(read('src/game/scenes/Arena.ts')).toContain('getUiFlags(window.location.search).lockstep ? 0 : ROLLBACK_WINDOW');
  });
});
