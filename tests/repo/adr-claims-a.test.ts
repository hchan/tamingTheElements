import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

/** Concrete, checkable claims of ADR-0001..0010 (paths, packages, constants, config). */
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const has = (p: string): boolean => existsSync(resolve(root, p));
const pkg = JSON.parse(read('package.json')) as {
  packageManager: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const adr = (n: string): string => read(`docs/adr/${n}`);

describe('ADR-0001 toolchain', () => {
  it('names packages that package.json has', () => {
    expect(adr('0001-phaser4-ts-vite-toolchain.md')).toMatch(/pnpm/);
    expect(pkg.packageManager).toMatch(/^pnpm@/);
    for (const d of ['phaser', 'typescript', 'vite', 'vitest', 'playwright']) expect(deps[d], d).toBeDefined();
    expect(deps['phaser']).toMatch(/^4\./);
    expect(read('tsconfig.base.json')).toMatch(/"strict":\s*true/);
    expect(read('vite.config.ts')).toMatch(/name: 'phaser'/);
  });
});

describe('ADR-0002 deterministic sim', () => {
  it('keeps the sim in src/core with SIM_VERSION', () => {
    expect(has('src/core/sim')).toBe(true);
    expect(read('src/core/version.ts')).toMatch(/export const SIM_VERSION\b/);
    expect(has('src/core/index.ts')).toBe(true);
  });
});

describe('ADR-0003 sfc32 streams', () => {
  it('has Sfc32, named streams, tests, and no mulberry32', () => {
    expect(read('src/core/rng/sfc32.ts')).toMatch(/export class Sfc32\b/);
    expect(read('src/core/rng/streams.ts')).toMatch(/export const STREAM_NAMES\b/);
    expect(has('src/core/rng/rng.test.ts')).toBe(true);
    expect(read('src/core/rng/sfc32.ts')).not.toMatch(/mulberry/i);
  });
});

describe('ADR-0004 no transcendentals', () => {
  it('lint bans Date, random and transcendentals; LUT and dir8 exist', () => {
    const lint = read('eslint.config.js');
    for (const n of ['Date', 'random', 'sin', 'cos', 'atan2']) expect(lint).toContain(`'${n}'`);
    expect(has('src/core/math/lut.generated.ts')).toBe(true);
    expect(read('src/core/math/dir8.ts')).toMatch(/export const DIR8_X\b/);
  });
});

describe('ADR-0005 AABB, no Arcade physics', () => {
  it('has aabbOverlap and the Phaser config enables no physics', () => {
    expect(read('src/core/math/aabb.ts')).toMatch(/export function aabbOverlap\b/);
    expect(read('src/game/boot/phaser-config.ts')).not.toMatch(/^\s*physics\s*:/m);
  });
});

describe('ADR-0006 fixed arena', () => {
  it('is 1280x720, FIT, roundPixels false', () => {
    const v = read('src/game/boot/viewport.ts');
    expect(v).toMatch(/LOGICAL_WIDTH = 1280\b/);
    expect(v).toMatch(/LOGICAL_HEIGHT = 720\b/);
    const c = read('src/game/boot/phaser-config.ts');
    expect(c).toMatch(/Scale\.FIT\b/);
    expect(c).toMatch(/roundPixels: false/);
  });
});

describe('ADR-0007 DOM menus', () => {
  it('has src/ui screens and no jQuery dependency', () => {
    expect(has('src/ui/screens')).toBe(true);
    expect(deps['jquery']).toBeUndefined();
  });
});

describe('ADR-0008 Agent interface', () => {
  it('has Agent plus bot, replay and scripted-AI implementations', () => {
    expect(read('src/core/agents/agent.ts')).toMatch(/export interface Agent\b/);
    for (const f of ['random-bot.ts', 'replay-agent.ts', 'scripted-ai']) expect(has(`src/core/agents/${f}`), f).toBe(true);
  });
});

describe('ADR-0009 stable event ids', () => {
  it('cites NETCODE.md and the retracted channel', () => {
    expect(adr('0009-events-carry-stable-ids.md')).toContain('docs/NETCODE.md');
    expect(has('docs/NETCODE.md')).toBe(true);
    expect(read('src/core/net/event-surface.ts')).toMatch(/retracted: SimEvent\[\]/);
  });
});

describe('ADR-0010 saves', () => {
  it('keeps the legacy key, v0/v1 migrations, IDB store and export/import', () => {
    expect(read('src/game/platform/storage/save-store.ts')).toMatch(/SAVE_KEY = 'Taming the Elements'/);
    for (const f of ['v0.ts', 'v1.ts']) expect(has(`src/core/save/${f}`), f).toBe(true);
    for (const f of ['idb-save-store.ts', 'local-save-store.ts', 'export-import.ts'])
      expect(has(`src/game/platform/storage/${f}`), f).toBe(true);
  });
});
