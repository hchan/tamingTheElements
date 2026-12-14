import { describe, expect, it } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch } from '../../sim/match';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { step } from '../../sim/step';
import { createObservationView, type ArcadeView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_EASY, AI_NORMAL, type ArcadeAiLevel } from './arcade-ai-knobs';
import { ZONER } from './arcade-ai';
import { ARCADE_AI_BENCH_HEAL_SKIP } from './arcade-ai';
import { benchHeal } from './arcade-kit';
import { SETUP, fighter, view, shotIn } from './arcade-test-kit';

const CAST = Cmd.elemental | Cmd.down;

describe('the Arcade AI uses the bench heal (support slice B)', () => {
  const casts = (a: Partial<ArcadeView>, level: ArcadeAiLevel = AI_NORMAL, opp = fighter(700, 300)): boolean =>
    (new ArcadeTactics(level, ZONER, false, ['none', 'none'], true).apply(view({ benchHealIn: 0, partnerPm: 250, ...a }, 0, fighter(200, 300), opp), 0) & CAST) === CAST;

  it('casts when the partner is below 30%, the pool is ready, and the hero is safe', () => {
    expect(casts({})).toBe(true);
    expect(casts({ partnerPm: 299 })).toBe(true);
    expect(casts({ partnerPm: 300 })).toBe(false);
    expect(casts({ partnerPm: 400 })).toBe(false);
    expect(casts({ partnerPm: -1 })).toBe(false);
    expect(casts({ benchHealIn: 1 })).toBe(false); // pool cooling
    expect(casts({ benchHealIn: -1 })).toBe(false); // refused (partner at restCap)
    expect(casts({ benchHealIn: undefined })).toBe(false); // hand-built view without the field
    expect(casts({ shots: [shotIn(10)] })).toBe(false); // a shot is coming
    expect(casts({ selfStun: 5 })).toBe(false);
    expect(casts({ oppStun: 5 })).toBe(false);
    expect(casts({}, AI_NORMAL, fighter(300, 300))).toBe(false); // foe in the face
    expect(casts({}, AI_NORMAL, fighter(600, 300))).toBe(false); // foe 400 px away: inside the 480 px safe radius
    expect(casts({}, AI_NORMAL, fighter(700, 300))).toBe(true);
    expect(casts({}, AI_EASY)).toBe(false);
  });

  it('the heal command never carries Up, even when the base command walks up', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER, false, ['none', 'none'], true);
    const v = view({ benchHealIn: 0, partnerPm: 250 }, 0, fighter(200, 600), fighter(700, 100));
    const out = t.apply(v, Cmd.up);
    expect(out & CAST).toBe(CAST);
    expect(out & Cmd.up).toBe(0);
  });

  it('the hero skip list: a listed hero returns no heal command, an unlisted one still heals, empty by default', () => {
    expect(ARCADE_AI_BENCH_HEAL_SKIP).toEqual([]);
    const v = (hero: string | undefined) => {
      const ov = view({ benchHealIn: 0, partnerPm: 250, ...(hero === undefined ? {} : { selfHero: hero }) }, 0, fighter(200, 300), fighter(700, 300));
      return benchHeal(AI_NORMAL, ov, ov.arcade as ArcadeView, true, ['ouroth']);
    };
    expect(v('ouroth')).toBe(0);
    expect(v('pax')).toBe(CAST);
    expect(v(undefined)).toBe(CAST);
    const ov = view({ benchHealIn: 0, partnerPm: 250, selfHero: 'ouroth' }, 0, fighter(200, 300), fighter(700, 300));
    expect(benchHeal(AI_NORMAL, ov, ov.arcade as ArcadeView, false, [])).toBe(0); // flag off: nothing
    expect(benchHeal(AI_NORMAL, ov, ov.arcade as ArcadeView, true, [])).toBe(CAST); // empty skip: heals
  });

  it('is on by default (64-seed GO): casts without the explicit flag, and not when the flag is passed off', () => {
    const v = view({ benchHealIn: 0, partnerPm: 250 });
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(v, 0) & CAST).toBe(CAST);
    expect(new ArcadeTactics(AI_NORMAL, ZONER, false, undefined, false).apply(v, 0) & CAST).not.toBe(CAST);
  });

  it('the observation reports the pool and refuses at restCap; the AI then heals the real partner', () => {
    const w = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('cyclonius'), xp: 1 }],
      p2: [{ character: characterId('pax'), xp: 1 }],
    }));
    const s = w.state;
    s.x[0] = 300; s.y[0] = 300; s.x[2] = 1100; s.y[2] = 300;
    s.hp[1] = 20; s.restCap[1] = s.maxHp[1] ?? 0;
    const a = createObservationView(w, 0).arcade;
    expect(a?.benchHealIn).toBe(0);
    expect(a?.partnerPm).toBeLessThan(500);
    const cmd = new ArcadeTactics(AI_NORMAL, ZONER, false, ['none', 'none'], true).apply(createObservationView(w, 0), 0);
    expect(cmd & CAST).toBe(CAST);
    step(w, [cmd, 0]);
    expect(s.hp[1]).toBeGreaterThan(20);
    expect(createObservationView(w, 0).arcade?.benchHealIn).toBeGreaterThan(0);
    s.hp[1] = s.restCap[1];
    expect(createObservationView(w, 0).arcade?.benchHealIn).toBe(-1);
  });
});
