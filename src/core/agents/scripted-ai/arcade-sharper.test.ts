import { afterEach, describe, expect, it } from 'vitest';
import { arcadePlayfield } from '../../data/arcade';
import { MAGIC_ENABLED } from '../../data/arcade-magic';
import { getCharacter } from '../../data/characters';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd, type Command } from '../../sim/commands';
import { SimEventKind } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { SIM_VERSION } from '../../version';
import { collectCommands, type ArcadeView, type FighterView, type ObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { ZONER, type ArcadeAiLevel } from './arcade-ai';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_FIRST_EASY_TICKS } from './arcade-ai-knobs';
import { overrideSharperFixes, sharperFixes, SHARPER_DEFAULTS, shotLands, slotDef, strikeLands, type SharperFixes } from './arcade-sharper';
import { ATTACK, MOVE } from './arcade-steer';
import { fighter, shotIn, view } from './arcade-test-kit';
import { ScriptedAI, scriptedProfileFor } from './index';

// Idea computer-uses-every-move-1228: five rules, all live since SIM_VERSION 189. Each case shows the fault with every rule off and none with the rule on.
const OFF: SharperFixes = { clinchStrike: false, firstMove: false, strikeReach: false, shotReach: false, lineStep: false };
const ON: SharperFixes = { clinchStrike: true, firstMove: true, strikeReach: true, shotReach: true, lineStep: true };
const PF = arcadePlayfield();

const tactics = (level: ArcadeAiLevel, on: Partial<SharperFixes>): ArcadeTactics =>
  new ArcadeTactics(level, ZONER, false, ['none', 'none'], false, false, false, false, undefined, false, false, undefined, { ...OFF, ...on });
/** What the Arcade layer sends for the base command `base` on its first tick, with only the rules in `on`. */
const send = (level: ArcadeAiLevel, on: Partial<SharperFixes>, v: ObservationView, base: Command = 0): Command => tactics(level, on).apply(v, base);
/** Traps, dash and weather cooling, so only the walk and the two moves are left; `melee`: the hero has a Charge. */
const calm = (hero: string, melee: boolean, more: Partial<ArcadeView> = {}): Partial<ArcadeView> =>
  ({ selfHero: hero, chargeIn: melee ? 500 : -1, trapIn: 500, dashIn: 500, weatherIn: 500, runIn: 500, ...more });
const cooling = (v: ObservationView, a: number, b: number): ObservationView => ({ ...v, cooldowns: [a, b, 0, 0] });
const hurt = (f: FighterView, hp: number): FighterView => ({ ...f, hp });

afterEach(() => { overrideSharperFixes(); });

describe('the switches', () => {
  it('ship on, and the override changes only what it names, until it is cleared', () => {
    expect(SHARPER_DEFAULTS).toEqual(ON);
    expect(sharperFixes()).toBe(SHARPER_DEFAULTS);
    overrideSharperFixes({ firstMove: false });
    expect(sharperFixes()).toEqual({ ...ON, firstMove: false });
    overrideSharperFixes();
    expect(sharperFixes()).toEqual(ON);
  });
});

describe('clinchStrike', () => {
  const clinch = (more: Partial<ArcadeView> = {}, x = 600): ObservationView => view(calm('brazgor', true, more), 5, fighter(x, 400), fighter(x + 10, 400));

  it('Hard strikes the foe it stands on instead of stepping apart', () => {
    const off = send(AI_HARD, {}, clinch());
    expect(off & MOVE).not.toBe(0);
    expect(off & ATTACK).toBe(0);
    const on = send(AI_HARD, { clinchStrike: true }, clinch());
    expect(on & MOVE).toBe(0);
    expect(on & ATTACK).not.toBe(0);
  });

  it('steps apart as before while its moves cool, over its combo cap, and on Normal', () => {
    for (const v of [cooling(clinch(), 30, 30), clinch({ combo: 9 })]) expect(send(AI_HARD, { clinchStrike: true }, v)).toBe(send(AI_HARD, {}, v));
    expect(send(AI_NORMAL, { clinchStrike: true }, clinch())).toBe(send(AI_NORMAL, {}, clinch()));
  });

  it('leaves the gap it keeps at a side wall alone', () => {
    const v = view(calm('brazgor', true), 5, fighter(PF.x + 30, 400), fighter(PF.x, 400));
    expect(send(AI_HARD, { clinchStrike: true }, v)).toBe(send(AI_HARD, {}, v));
  });
});

describe('firstMove', () => {
  const near = (hero: string, melee: boolean, gap: number): ObservationView => view(calm(hero, melee), 5, fighter(400, 400), fighter(400 + gap, 400));

  it.each([
    { hero: 'pax', melee: true, close: 250, far: 500 },
    { hero: 'rokcore', melee: true, close: 250, far: 500 },
    { hero: 'ishimi', melee: false, close: 250, far: 500 },
    { hero: 'morblass', melee: false, close: 500, far: 700 },
  ])('$hero presses it near the foe and not from afar', (c) => {
    const v = near(c.hero, c.melee, c.close);
    expect(send(AI_NORMAL, {}, v) & Cmd.primary).toBe(0);
    expect(send(AI_NORMAL, { firstMove: true }, v) & Cmd.primary).toBe(Cmd.primary);
    expect(send(AI_NORMAL, { firstMove: true }, near(c.hero, c.melee, c.far)) & Cmd.primary).toBe(0);
    expect(send(AI_NORMAL, { firstMove: true }, cooling(v, 9, 0)) & Cmd.primary).toBe(0);
  });

  it('Fiara heals when hurt, with no shot on the way', () => {
    const press = (on: boolean, hp: number, more: Partial<ArcadeView> = {}): Command =>
      send(AI_NORMAL, { firstMove: on }, view(calm('fiara', false, more), 5, hurt(fighter(200, 300), hp), fighter(900, 300))) & Cmd.primary;
    expect(press(false, 40)).toBe(0);
    expect(press(true, 40)).toBe(Cmd.primary);
    expect(press(true, 80)).toBe(0);
    expect(press(true, 40, { shots: [shotIn(20)] })).toBe(0);
  });

  it('Easy only wants it in a part of the time', () => {
    const presses = (from: number): number => {
      const t = tactics(AI_EASY, { firstMove: true });
      let n = 0;
      for (let k = 0; k < 90; k++) if ((t.apply({ ...near('pax', true, 250), tick: from + k }, 0) & Cmd.primary) !== 0) n++;
      return n;
    };
    expect(presses(512)).toBeGreaterThan(0);
    expect(presses(512 + ARCADE_AI_FIRST_EASY_TICKS)).toBe(0);
  });
});

describe('strikeReach', () => {
  const at = (gapX: number): ObservationView => view(calm('brazgor', true), 5, fighter(400, 300), fighter(400 + gapX, 300));

  it('drops a strike that cannot reach and keeps one that can', () => {
    expect(send(AI_NORMAL, {}, at(600), Cmd.primary) & Cmd.primary).toBe(Cmd.primary);
    expect(send(AI_NORMAL, { strikeReach: true }, at(600), Cmd.primary) & Cmd.primary).toBe(0);
    expect(send(AI_NORMAL, { strikeReach: true }, at(110), Cmd.primary) & Cmd.primary).toBe(Cmd.primary);
  });

  const melee = (hero: string): NonNullable<ReturnType<typeof slotDef>> => {
    const d = [slotDef(hero, 0), slotDef(hero, 1)].find((x) => x?.kind === 'melee');
    if (d === undefined) throw new Error(hero);
    return d;
  };

  it('reads the real box of a lunging strike', () => {
    const lunge = melee('durrok');
    const end = 80 + (lunge.w ?? 0) + (lunge.lungePx ?? 0);
    expect(lunge.lungePx).toBeGreaterThan(0);
    expect(strikeLands(lunge, fighter(0, 0), fighter(end - 1, 0), 0)).toBe(true);
    expect(strikeLands(lunge, fighter(0, 0), fighter(end, 0), 0)).toBe(false);
    expect(strikeLands(lunge, fighter(0, 0), fighter(end + 39, 0), 0, 40)).toBe(true);
    expect(strikeLands(lunge, fighter(0, 0), fighter(100, 0), 4)).toBe(false); // aimed the other way
  });

  it('reads the real box of a centred strike, which has no direction', () => {
    const burst = melee('glimmaw'); // 100 px square: 10 px past each side of an 80 px body
    expect(strikeLands(burst, fighter(100, 100), fighter(189, 100), 4)).toBe(true);
    expect(strikeLands(burst, fighter(100, 100), fighter(190, 100), 0)).toBe(false);
  });
});

describe('shotReach', () => {
  const at = (hero: string, gapX: number, gapY: number): ObservationView => view(calm(hero, false), 5, fighter(300, 300), fighter(300 + gapX, 300 + gapY));

  it('Glimmaw does not fire an orb that stops short, and walks in instead of holding off', () => {
    const v = at('glimmaw', 640, 0);
    expect(send(AI_NORMAL, {}, v, Cmd.primary | Cmd.right) & Cmd.primary).toBe(Cmd.primary);
    const on = send(AI_NORMAL, { shotReach: true }, v, Cmd.primary | Cmd.right);
    expect(on & Cmd.primary).toBe(0);
    expect(on & MOVE).toBe(Cmd.right);
    expect(send(AI_NORMAL, { shotReach: true }, at('glimmaw', 400, 0), Cmd.primary | Cmd.right) & Cmd.primary).toBe(Cmd.primary);
  });

  it('drops a shot that flies past the foe', () => {
    const v = at('morblass', 600, 280); // auto-faced along the row, 280 px off it
    expect(send(AI_NORMAL, {}, v, Cmd.primary) & Cmd.primary).toBe(Cmd.primary);
    expect(send(AI_NORMAL, { shotReach: true }, v, Cmd.primary) & Cmd.primary).toBe(0);
  });

  it('reads the flight of a shot', () => {
    const def = slotDef('morblass', 0);
    if (def === undefined) throw new Error('no def');
    expect(shotLands(def, fighter(300, 300), fighter(900, 580), 0, 60)).toBe(false);
    expect(shotLands(def, fighter(300, 300), fighter(900, 300), 0)).toBe(true);
    expect(shotLands(def, fighter(300, 300), fighter(900, 300), 4)).toBe(false);
    expect(shotLands(def, fighter(300, 300), fighter(600, 600), 7)).toBe(true);
  });
});

describe('lineStep', () => {
  // 620 px off and 200 px below: no row, column or diagonal shared, inside the band the zoning holds.
  const at = (more: Partial<ArcadeView> = {}): ObservationView => cooling(view(calm('cyclonius', false, more), 5, fighter(300, 300), fighter(920, 500)), 20, 20);

  it('a ranged hero the zoning leaves standing steps across onto the row', () => {
    expect(send(AI_NORMAL, {}, at())).toBe(0);
    expect(send(AI_NORMAL, { lineStep: true }, at())).toBe(Cmd.down);
  });

  it('not on Easy, not with a partner, not into a rock', () => {
    const rocks: ArcadeView['rocks'] = [{ x: 300, y: 381, w: 80, h: 80 }];
    expect(send(AI_EASY, { lineStep: true }, at())).toBe(send(AI_EASY, {}, at()));
    for (const more of [{ partnerPm: 1000 }, { rocks }]) expect(send(AI_NORMAL, { lineStep: true }, at(more))).toBe(send(AI_NORMAL, {}, at(more)));
  });

  it('not onto a line a rock cuts: the shots along it are dropped, so the hero would only stand there', () => {
    const cut: ArcadeView['rocks'] = [{ x: 600, y: 440, w: 120, h: 120 }];
    const aside: ArcadeView['rocks'] = [{ x: 600, y: 200, w: 120, h: 120 }];
    expect(send(AI_NORMAL, { lineStep: true }, at({ rocks: cut }))).toBe(send(AI_NORMAL, {}, at({ rocks: cut })));
    expect(send(AI_NORMAL, { lineStep: true }, at({ rocks: aside }))).toBe(Cmd.down);
  });

  it('Hyalia still hits a standing foe with a rock on its row (Normal, seed 1: 0 hits in 50 s before the rock test, 8 without the rule)', () => {
    const hits = (on: Partial<SharperFixes>): number => {
      const [foe, hero] = [characterId('fiara'), characterId('hyalia')];
      const w = createMatch({
        simVersion: SIM_VERSION, seed: 1, chapter: 1, difficulty: 1,
        flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true },
        p1: [{ character: foe, xp: 0 }], p2: [{ character: hero, xp: 0 }],
      });
      const ai = new ScriptedAI(scriptedProfileFor(getCharacter(hero), getCharacter(foe)), { id: 'p2', level: AI_NORMAL, sharper: { ...ON, ...on } });
      let n = 0;
      for (let t = 0; t < 2500; t++) for (const e of step(w, collectCommands(w, [undefined, ai]))) if (e.kind === SimEventKind.damage && e.attacker === 1) n++;
      return n;
    };
    const without = hits({ lineStep: false });
    expect(without).toBeGreaterThan(0);
    expect(hits({})).toBeGreaterThanOrEqual(without);
  });
});

describe('a stale fight', () => {
  it('gets none of the filters, so they cannot hold a stalemate', () => {
    const v = view(calm('brazgor', true), 5, fighter(400, 300), fighter(1000, 300));
    const late = (on: Partial<SharperFixes>): Command => {
      const t = tactics(AI_NORMAL, on);
      t.apply(v, 0);
      return t.apply({ ...v, tick: 5000 }, Cmd.primary);
    };
    expect(late({}) & Cmd.primary).toBe(Cmd.primary);
    expect(late({ strikeReach: true, shotReach: true })).toBe(late({}));
  });
});
