import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const det = read('docs/DETERMINISM.md');
const net = read('docs/NETCODE.md');
const save = read('docs/SAVE-FORMAT.md');
const num = (src: string, name: string): number => {
  const m = new RegExp(`export const ${name}\\s*(?::[^=]+)?=\\s*(\\d+);`).exec(src);
  if (!m) throw new Error(`no constant ${name}`);
  return Number(m[1]);
};

describe('DETERMINISM, NETCODE and SAVE-FORMAT claims match the code', () => {
  it('every src/tests/tools/docs path the three docs name exists', () => {
    for (const doc of [det, net, save]) {
      for (const m of doc.matchAll(/`((?:src|tests|tools|docs)\/[^`\s]+)`/g)) {
        const p = (m[1] as string).split('#')[0] as string;
        if (p.includes('*')) continue;
        expect(existsSync(p), p).toBe(true);
      }
    }
  });

  it('DETERMINISM arcade constants: stun immunity, hit-stop, meter, super, slow-mo', () => {
    const a = read('src/core/data/arcade.ts');
    expect(num(a, 'STUN_IMMUNE_TICKS')).toBe(30);
    expect(det).toContain('`STUN_IMMUNE_TICKS` (30;');
    expect(a).toContain('HIT_STOP_TICKS: PerStrength = [4, 6, 8, 10]');
    expect(num(a, 'KO_HIT_STOP_TICKS')).toBe(30);
    expect(det).toContain('(4, 6, 8, 10; KO 30)');
    expect(num(a, 'METER_BAR') * num(a, 'METER_BARS')).toBe(3000);
    expect(num(a, 'METER_CAST')).toBe(20);
    expect(det).toContain('+20 per cast');
    expect(det).toContain('capped at 3000');
    expect(num(a, 'SUPER_FREEZE_TICKS')).toBe(16);
    expect(det).toContain('for 16 ticks');
    expect(num(a, 'KO_SLOWMO_TICKS')).toBe(60);
    expect(det).toContain('for the 60 ticks before `slowMoUntil`');
    expect(num(read('src/core/data/arcade-traps.ts'), 'TRAP_HIT_FLOOR')).toBe(20);
    expect(det).toContain('`Math.max(base * pm / 1000, 20)`');
  });

  it('NETCODE session defaults match net/*.ts', () => {
    const s = read('src/core/net/session.ts');
    const t = read('src/core/net/session-types.ts');
    expect(s).toContain('opts.inputDelay ?? 2');
    expect(s).toContain('opts.maxInputDelay ?? 4');
    expect(s).toContain('opts.hashInterval ?? 50');
    expect(num(t, 'DEFAULT_TIMEOUT_TICKS')).toBe(250);
    expect(num(t, 'DEFAULT_PAUSE_TIMEOUT_TICKS')).toBe(1500);
    expect(net).toContain('`timeoutTicks` (250 = 5 s)');
    expect(net).toContain('`pauseTimeoutTicks` (1500 = 30 s)');
    expect(net).toContain('`hashInterval` ticks (50)');
    expect(net).toContain('`simTick + inputDelay` (2, raised one step at a time to at most 4');
    expect(s).toContain('new SnapshotRing(this.world.state, this.rbWindow + 2)');
    expect(net).toContain('`SnapshotRing` (depth window + 2)');
  });

  it('NETCODE packet and rollback limits match', () => {
    const p = read('src/core/net/packet.ts');
    expect(num(p, 'MAX_INPUTS_PER_PACKET')).toBe(64);
    expect(num(p, 'MAX_HASHES_PER_PACKET')).toBe(4);
    expect(net).toContain('all inputs the peer has not acked (up to 64)');
    expect(net).toContain('the last 4 state hashes');
    expect(read('src/core/net/hash-log.ts')).toContain('const HASH_HISTORY = 64;');
    expect(net).toContain('hash history keeps the last 64 ticks');
    expect(num(read('src/core/net/limits.ts'), 'ROLLBACK_WINDOW')).toBe(8);
    expect(net).toContain('the Arena uses 8');
    expect(net).toContain('production defaults to window 8');
    expect(read('src/game/scenes/Arena.ts')).toContain('ROLLBACK_WINDOW');
    expect(net).toContain('`online:measure` now defaults to the contract `ROLLBACK_WINDOW`');
    expect(read('tools/online-measure.ts')).toContain('String(ROLLBACK_WINDOW)');
  });

  it('NETCODE command width and commands named exist', () => {
    expect(read('src/core/sim/commands.ts')).toContain('CMD_MAX = 0x3ffff');
    expect(net).toContain('4 bytes on the wire (18 bits)');
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    for (const c of ['sim:net', 'online:measure']) {
      expect(pkg.scripts[c], c).toBeDefined();
    }
    expect(net).toContain('pnpm sim:net');
    for (const f of ['--ticks', '--jitter', '--loss', '--delay']) expect(read('tools/sim/run-net.ts')).toContain(f);
  });

  it('SAVE-FORMAT versions, defaults and storage constants match', () => {
    const v2 = read('src/core/save/v2.ts');
    expect(num(v2, 'SAVE_SCHEMA_VERSION')).toBe(2);
    expect(save).toContain('`SAVE_SCHEMA_VERSION = 2`');
    expect(save).toContain('`schemaVersion` > 2');
    expect(read('src/core/data/settings.ts')).toMatch(/Largest: 1\.6,/);
    expect(read('src/core/save/v1.ts')).toContain('DISPLAY_SCALE.Largest');
    expect(save).toContain('`displaySettings: 1.6`');
    expect(save).not.toContain('1.25');
    const idb = read('src/game/platform/storage/idb-save-store.ts');
    expect(idb).toContain("DB_NAME = 'tte'");
    expect(idb).toContain('DB_VERSION = 1');
    expect(idb).toContain('const MAX_BACKUPS = 5;');
    expect(save).toContain('IndexedDB database `tte` (v1)');
    expect(save).toContain('last 5 kept');
    expect(read('src/game/platform/input/bindings.ts')).toContain("BINDINGS_VERSION_KEY = '_v'");
    expect(save).toContain("`_v: ['2']`");
  });
});
