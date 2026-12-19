import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const det = read('docs/DETERMINISM.md');

describe('docs/DETERMINISM.md claims (batch 28)', () => {
  it('every cited source path exists', () => {
    for (const p of [
      'src/core/sim/match.ts', 'src/core/sim/commands.ts', 'src/core/sim/hash.ts',
      'src/core/data/types.ts', 'src/game/loop/fixed-step-driver.ts', 'src/core/data/abilities-a.ts',
      'src/core/data/abilities-b.ts', 'src/core/data/abilities-b.test.ts', 'src/core/rng/sfc32.ts',
      'src/core/rng/streams.ts', 'src/core/rng/seed.ts', 'src/core/agents/agent-rng.ts',
      'src/core/agents/scripted-ai/arcade.ts', 'src/core/math/compare.ts', 'src/core/math/lut.generated.ts',
      'src/game/fx/event-fx.ts', 'tools/gen/gen-luts.ts', 'tests/lint/core-bans.test.ts',
      'tests/repo/sim-feed-no-wallclock.test.ts', 'docs/adr/0003-sfc32-rng-streams.md',
      'docs/adr/0004-no-transcendentals-in-core.md',
    ]) {
      // The doc links ADRs relative to docs/ and cites abilities-b.ts by bare name.
      const cited = p.replace(/^docs\//, '').replace('src/core/data/abilities-b.ts', 'abilities-b.ts');
      expect(det).toContain(cited);
      expect(existsSync(resolve(root, p)), p).toBe(true);
    }
  });

  it('TICK_MS is 20 (50 Hz)', () => {
    expect(det).toContain('50 Hz, so one tick is 20 ms');
    expect(read('src/core/data/types.ts')).toContain('export const TICK_MS = 20;');
  });

  it('sim stream names are combat, capture, spawn, meta, cosmetic', () => {
    expect(det).toContain('combat, capture, spawn, meta, cosmetic');
    expect(read('src/core/rng/streams.ts')).toContain(
      "STREAM_NAMES = ['combat', 'capture', 'spawn', 'meta', 'cosmetic']",
    );
  });

  it('agent and arcade AI stream names match', () => {
    const s = read('src/core/rng/streams.ts');
    expect(det).toContain('`ai.p1, ai.p2`');
    expect(s).toContain("AGENT_STREAM_NAMES = ['ai.p1', 'ai.p2']");
    expect(det).toContain('`ai.arcade.p1, ai.arcade.p2`');
    expect(s).toContain("ARCADE_AI_STREAM_NAMES = ['ai.arcade.p1', 'ai.arcade.p2']");
  });

  it('seeding discards the first 15 outputs', () => {
    expect(det).toContain('first 15 outputs are discarded');
    expect(read('src/core/rng/seed.ts')).toContain('const DISCARD = 15;');
  });

  it('compareStrings and compareNumbers are exported from math/compare.ts', () => {
    const c = read('src/core/math/compare.ts');
    expect(det).toContain('`compareStrings`, `compareNumbers`');
    expect(c).toContain('export function compareStrings');
    expect(c).toContain('export function compareNumbers');
  });

  it('ability tables carry cooldownTicks and durationTicks', () => {
    const a = read('src/core/data/abilities-a.ts') + read('src/core/data/abilities-b.ts');
    expect(det).toContain('`cooldownTicks`, `durationTicks`');
    expect(a).toContain('cooldownTicks');
    expect(a).toContain('durationTicks');
  });

  it('arcade AI exposes diagonalLine and an impactIn threat predictor', () => {
    const a = read('src/core/agents/scripted-ai/arcade.ts');
    expect(det).toContain('`diagonalLine`');
    expect(det).toContain('`impactIn`');
    expect(a).toContain('diagonalLine');
    expect(a).toMatch(/impactIn/);
  });

  it('lint ban list names the escape hatches and Math members', () => {
    const cfg = read('eslint.config.js');
    expect(det).toContain('`WeakRef`, `FinalizationRegistry`');
    expect(cfg).toContain('WeakRef');
    expect(cfg).toContain('FinalizationRegistry');
    expect(cfg).toContain('hypot');
    expect(cfg).toContain('cbrt');
  });

  it('LUT generator reads the legacy rules fixture', () => {
    expect(det).toContain('tests/fixtures/legacy/rules.json');
    expect(existsSync(resolve(root, 'tests/fixtures/legacy/rules.json'))).toBe(true);
    expect(read('tools/gen/gen-luts.ts')).toContain('rules.json');
  });

  it('stream snapshots are 4 words per stream', () => {
    expect(read('src/core/rng/streams.ts')).toContain('STREAM_NAMES.length * 4');
  });
});
