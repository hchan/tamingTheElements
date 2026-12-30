import { describe, expect, it, vi } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch, type MatchSetup } from '../../sim/match';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { ARCADE_WORLD_BASE, ArcadeW } from '../../sim/state';
import { step } from '../../sim/step';
import { createObservationView, type ArcadeView, type FighterView } from '../agent';
import { getCharacter } from '../../data/characters';
import { collectCommands } from '../agent';
import { EntityFlag } from '../../sim/state';
import { SimEventKind } from '../../sim/events';
import { controlledId } from '../../sim/systems/movement';
import { ArcadeTactics } from './arcade';
import { AI_HARD, AI_NORMAL, NO_PLAN, RUSHDOWN, TURTLE, ZONER } from './arcade-ai';
import { ScriptedAI, scriptedProfileFor } from './index';
import { SETUP, fighter, view, shotIn } from './arcade-test-kit';

// The numbers here are about their own rule, not the hour: day phase damage (tested in luminance-*.test.ts) is off.
vi.mock('../../sim/systems/arcade/luminance', (orig) => orig<typeof import('../../sim/systems/arcade/luminance')>().then((m) => ({ ...m, LUMINANCE_SIM_ON: false })));

describe('the Arcade AI in a match (WP-arcade-ai-personalities)', () => {
  /** Defence events of a Hard scripted Pax with `style`, facing Sindarosa firing along its row for 1500 ticks. */
  function defence(style: 0 | 1 | 2): Record<string, number> {
    const world = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    }));
    const s = world.state;
    const ai = controlledId(world, 1);
    s.hp[ai] = 100_000;
    s.maxHp[ai] = 100_000;
    const profile = scriptedProfileFor(getCharacter(characterId('pax')), getCharacter(characterId('sindarosa')));
    const agent = new ScriptedAI(profile, { id: 'ai', level: AI_HARD, personality: style });
    const shooter = { id: 'shooter', observe: () => Cmd.primary | Cmd.right, save: () => null, load: () => undefined };
    const out = { guarded: 0, parried: 0, perfectDodge: 0 };
    for (let i = 0; i < 1500; i++) {
      // Both pinned on one row, 700 px apart (the AI's dashes still make it invulnerable, they just do not move it).
      const me = controlledId(world, 0);
      [s.x[me], s.y[me], s.x[ai], s.y[ai]] = [200, 360, 900, 360];
      for (const e of step(world, collectCommands(world, [shooter, agent]))) {
        if (e.kind === SimEventKind.guarded) out.guarded++;
        if (e.kind === SimEventKind.parried) out.parried++;
        if (e.kind === SimEventKind.perfectDodge) out.perfectDodge++;
      }
    }
    return out;
  }

  it('a Hard Turtle guards and parries the shots it observes; a Hard Rushdown dodges through them', () => {
    const turtle = defence(TURTLE);
    expect(turtle.guarded).toBe(10); // 12 before the eased Hard row (SIM_VERSION 172)
    expect(turtle.parried).toBe(7);
    expect(defence(RUSHDOWN).perfectDodge).toBe(12); // 16 before the eased Hard row (SIM_VERSION 172)
  });
});

describe('the Arcade AI tags (WP-arcade-tag)', () => {
  const low = (hp: number): FighterView => ({ ...fighter(200, 300), hp });

  it('the view carries the tag cooldown and the swap1 partner HP per mille (-1 once it is down)', () => {
    const world = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('fiara'), xp: 1 }],
    }));
    const s = world.state;
    s.hp[1] = (s.maxHp[1] ?? 0) / 2;
    s.teams[1] = (s.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] ?? 0) + 40;
    expect(createObservationView(world, 0).arcade).toMatchObject({ tagIn: 40, partnerPm: 500 });
    expect(createObservationView(world, 1).arcade).toMatchObject({ tagIn: 0, partnerPm: -1 });
    s.flags[1] = (s.flags[1] ?? 0) | EntityFlag.dead;
    expect(createObservationView(world, 0).arcade?.partnerPm).toBe(-1);
  });

  it('tags when low and the partner is healthier by the margin, free, ready and unthreatened; no draw', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    const tags = (a: Partial<ArcadeView>, hp = 30): boolean =>
      (t.apply(view(a, 0, low(hp)), Cmd.left) & Cmd.swap1) !== 0;
    expect(tags({ partnerPm: 600 })).toBe(true);
    expect(tags({ partnerPm: 600 }, 34)).toBe(true);
    expect(tags({ partnerPm: 600 }, 35)).toBe(false); // not below ARCADE_AI_TAG_BELOW_PM
    expect(tags({ partnerPm: 550 })).toBe(false); // not more than ARCADE_AI_TAG_MARGIN_PM healthier
    expect(tags({ partnerPm: -1 }, 1)).toBe(false); // no partner (1v1, or down)
    expect(tags({ partnerPm: 900, tagIn: 1 })).toBe(false); // cooldown
    expect(tags({ partnerPm: 900, selfStun: 5 })).toBe(false); // not free
    expect(t.save()).toEqual({ mem: [-1, 0, -1, 0, NO_PLAN, 0, ZONER, 0, 0, 0, 130, -1000, 0, 500, 0, 0, 0, 0, 0, 30, 0, 0, 0, -1000, 55, 55], rng: null });
    expect(tags({ partnerPm: 900, shots: [shotIn(10)] })).toBe(false); // threatened
  });

  it('3v3 (WP-arcade-3v3): the view carries both bench heroes in tag order, a downed one skipped', () => {
    const world = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: ['sindarosa', 'fiara', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
    }));
    const s = world.state;
    s.hp[1] = (s.maxHp[1] ?? 0) / 2;
    s.hp[2] = (s.maxHp[2] ?? 0) / 4;
    expect(createObservationView(world, 0).arcade).toMatchObject({ partnerPm: 500, partner2Pm: 250 });
    s.flags[1] = (s.flags[1] ?? 0) | EntityFlag.dead;
    expect(createObservationView(world, 0).arcade).toMatchObject({ partnerPm: 250, partner2Pm: -1 });
  });

  it('3v3: tags in the healthier bench hero, with Tag 2 when it is the second one', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    const tag = (a: Partial<ArcadeView>): number => t.apply(view(a, 0, low(30)), Cmd.left) & (Cmd.swap1 | Cmd.swap2);
    expect(tag({ partnerPm: 400, partner2Pm: 900 })).toBe(Cmd.swap2);
    expect(tag({ partnerPm: 900, partner2Pm: 400 })).toBe(Cmd.swap1);
    expect(tag({ partnerPm: 700, partner2Pm: 700 })).toBe(Cmd.swap1);
    expect(tag({ partnerPm: 100, partner2Pm: 200 })).toBe(0); // neither is healthier by the margin
  });

  it('two scripted AIs in a 2v2 Arcade match tag, enter with their entrance attack and finish the match', () => {
    const setup: MatchSetup = {
      ...SETUP, seed: 21, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('curomo'), xp: 1 }],
      p2: [{ character: characterId('lavax'), xp: 1 }, { character: characterId('cyclonius'), xp: 1 }],
    };
    const world = createMatch(setup);
    const ai = (me: string, opp: string, id: string): ScriptedAI =>
      new ScriptedAI(scriptedProfileFor(getCharacter(characterId(me)), getCharacter(characterId(opp))), { id, level: AI_HARD });
    const agents = [ai('sindarosa', 'lavax', 'a'), ai('lavax', 'sindarosa', 'b')] as const;
    let tags = 0;
    let ended = false;
    for (let i = 0; i < 20_000 && !ended; i++) {
      for (const e of step(world, collectCommands(world, agents))) {
        if (e.kind === SimEventKind.tagIn) tags++;
        if (e.kind === SimEventKind.matchEnded) ended = true;
      }
    }
    expect(tags).toBe(7); // 9 before a Hard ranged hero stopped being held to its old step (hard-weaker-than-normal-1229, SIM_VERSION 193, still 9 with it held); 11 before Run boost and stun break live (run-boost-and-stun-break-1227, SIM_VERSION 192), still 11 with both flags off; 17 before turned shot boxes (effects-add-up-and-partners-aim-1228, SIM_VERSION 191, still 17 with them off); 9 before a tag cleared the incoming hero's old knockback (nothing-leaves-the-arena-1228, SIM_VERSION 190); 10 before the five rules of computer-uses-every-move-1228 (SIM_VERSION 189, still so with the five off); 7 before the Super combo life limit went live (SIM_VERSION 187); 5 before the Guard feint went live (182); 7 before the AI let go of Down to Cleanse itself (ai-cleanse-clears-down-1224); 10 before Hard ease A2 (SIM_VERSION 172); was 8 before Dust Devil went live (SIM_VERSION 169), 6 before Magma Vent (167)
    expect(ended).toBe(true);
  });
});
