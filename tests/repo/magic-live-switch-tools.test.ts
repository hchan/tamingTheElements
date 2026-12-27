import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MatchSetup } from '../../src/core/sim/match';
import type { SimWorld } from '../../src/core/sim/world';
import { RACES, type MatchOptions } from '../../tools/sim/run-match-types';

// The match runner and the golden recorder must read `MAGIC_ENABLED`, so both values are injected. `TTE_SIM_FLAGS`
// still wins in the runner.
const hook = vi.hoisted(() => ({ on: false, setups: [] as MatchSetup[] }));
vi.mock('../../src/core/data/arcade-magic', async (orig) => {
  const real = await orig<typeof import('../../src/core/data/arcade-magic')>();
  return { ...real, get MAGIC_ENABLED() { return hook.on; } };
});
vi.mock('../../src/core/sim/match', async (orig) => {
  const real = await orig<typeof import('../../src/core/sim/match')>();
  return { ...real, createMatch: (s: MatchSetup) => { hook.setups.push(s); return real.createMatch(s); } };
});
// Only the setups and recorded headers are read here, so the sim just counts ticks (the recorder checks them).
vi.mock('../../src/core/sim/step', async () => {
  const { World } = await import('../../src/core/sim/state');
  return { step: (w: SimWorld) => { w.state.world[World.tick] = (w.state.world[World.tick] ?? 0) + 1; return []; } };
});

afterEach(() => {
  vi.unstubAllEnvs();
  hook.setups.length = 0;
});

const race = RACES[0] ?? 'fire';
const options: MatchOptions = {
  raceA: race, raceB: RACES[1] ?? 'water', agentA: 'idle', agentB: 'idle', seed: 1, level: 1, difficulty: 1, aIsTeam0: true, maxTicks: 1,
};

async function runnerMagic(on: boolean, ruleset: 'classic' | 'arcade', env = ''): Promise<boolean | undefined> {
  const { runMatch } = await import('../../tools/sim/run-match-sim');
  hook.on = on;
  hook.setups.length = 0;
  vi.stubEnv('TTE_SIM_FLAGS', env);
  runMatch({ ...options, ruleset });
  return hook.setups[0]?.flags.withMagic;
}

/** Golden file name to whether its recorded header turns magic on. The recorder reads the switch at import time. */
async function goldenMagic(on: boolean): Promise<Map<string, boolean>> {
  hook.on = on;
  vi.resetModules();
  const { buildOutputs } = await import('../../tools/gen/record-golden');
  return new Map(buildOutputs('arcade').map((o) => {
    const { header } = JSON.parse(o.text) as { header: { flags: string } };
    return [o.url.pathname.split('/').at(-1)?.replace('.replay.json', '') ?? '', header.flags.split(',').includes('withMagic')];
  }));
}

const AI_GOLDENS = ['arcade-1v1', 'arcade-roster24-b1', 'arcade-roster24-b2', 'arcade-roster24-b3'];

describe.each([false, true])('magic live switch %s in the tools', (on) => {
  it('sets withMagic in an Arcade runner match and leaves Classic alone', async () => {
    expect(await runnerMagic(on, 'arcade')).toBe(on);
    expect(await runnerMagic(on, 'classic')).toBe(false);
  });

  it('lets TTE_SIM_FLAGS override the switch', async () => {
    expect(await runnerMagic(on, 'arcade', 'withMagic')).toBe(true);
    expect(await runnerMagic(on, 'arcade', 'withMagic=0')).toBe(false);
  });

  it('sets withMagic in the AI-played goldens; only the magic golden turns it on by itself', async () => {
    const got = await goldenMagic(on);
    for (const name of AI_GOLDENS) expect(got.get(name), name).toBe(on);
    expect(got.get('arcade-magic')).toBe(true);
    for (const [name, value] of got) {
      if (name !== 'arcade-magic' && !AI_GOLDENS.includes(name)) expect(value, name).toBe(false);
    }
  });
});

describe('assist in the match runner (live since SIM_VERSION 183)', () => {
  it('sets yAssist in an Arcade team fight only, and TTE_SIM_FLAGS still wins', async () => {
    const { runMatch } = await import('../../tools/sim/run-match-sim');
    const flag = (ruleset: 'classic' | 'arcade', teamSize: 1 | 2, env = ''): boolean => {
      hook.setups.length = 0;
      vi.stubEnv('TTE_SIM_FLAGS', env);
      runMatch({ ...options, ruleset, teamSize });
      return hook.setups[0]?.flags.yAssist === true;
    };
    expect(flag('arcade', 2)).toBe(true);
    expect(flag('arcade', 1)).toBe(false);
    expect(flag('classic', 2)).toBe(false);
    expect(flag('arcade', 2, 'yAssist=0')).toBe(false);
  });
});
