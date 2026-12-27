import { describe, expect, it } from 'vitest';
import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, CHARACTERS, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, RoundPhase, ROUND_TIMER_TICKS, step, TRAP_TEAM_MAX,
  type CharacterId, type MatchSetup, type SimWorld,
} from '@core/index';
import { buildSlots, DEFAULT_KEY_LABELS, type ArcadeBar } from '../hud/action-bar';

/** The Trap box must show the cap the sim really enforces: every hero plants in a real match until refused. */
const arc: ArcadeBar = { meter: 0, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: -1, cleanseIn: 0, keepCharge: false };

function duel(hero: CharacterId): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: hero, xp: 1 }],
    p2: [{ character: CHARACTERS[0]?.id as CharacterId, xp: 1 }],
  };
  const w = createMatch(setup);
  const a = w.state.arcade;
  a[ARCADE_WORLD_BASE + ArcadeW.round] = 1;
  a[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
  a[ARCADE_WORLD_BASE + ArcadeW.phaseUntil] = 0;
  a[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = ROUND_TIMER_TICKS;
  a[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  a[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  return w;
}

/** The Trap box's words for the hero with the cooldown cleared, and the live count the sim reports. */
function box(w: SimWorld, hero: string): { note: string; count: number; disabled: boolean } {
  w.state.arcade[ArcadeE.trapReadyAt + 0 * ARCADE_E] = 0;
  const bar = createRenderView(w).actionBar(0);
  if (!bar?.trap) throw new Error('no trap');
  const slot = buildSlots(bar, DEFAULT_KEY_LABELS, { ...arc, hero }).find((s) => s.kind === 'trap');
  return { note: slot?.note ?? '', count: bar.trap.count, disabled: slot?.disabled === true };
}

/** Presses Trap at fresh spots until the count stops rising. Well inside the arming time, so nothing fires. */
function plantAll(w: SimWorld, hero: string): number {
  for (let i = 0; i < TRAP_TEAM_MAX + 1; i++) {
    const s = w.state;
    s.x[0] = 150 + i * 150; s.y[0] = 300; s.dir[0] = 0;
    s.x[1] = 1100; s.y[1] = 500;
    box(w, hero);
    step(w, [Cmd.trap, 0]);
    for (let t = 0; t < 4; t++) step(w, [0, 0]);
  }
  return box(w, hero).count;
}

describe('the Trap box cap matches the sim', () => {
  it.each(CHARACTERS.map((c) => c.id))('%s', (hero) => {
    const w = duel(hero);
    const before = box(w, hero).note;
    expect(box(w, hero).disabled).toBe(false);
    const planted = plantAll(w, hero);
    expect(planted).toBeGreaterThan(0);
    expect(before).toMatch(new RegExp(` 0/${String(planted)}$`));
    expect(box(w, hero).note).toMatch(/ full$/);
    expect(box(w, hero).disabled).toBe(true);
  });

  it('a hero limited to one reads full while the team already has a trap out', () => {
    const w = duel('zephra' as CharacterId);
    plantAll(w, 'zephra');
    const bar = createRenderView(w).actionBar(0);
    if (!bar?.trap) throw new Error('no trap');
    const trap = { ...bar.trap, count: 1, readyTick: 0 };
    for (const hero of ['pax', 'lavax', 'rokcore', 'wispera']) {
      expect(buildSlots({ ...bar, trap }, DEFAULT_KEY_LABELS, { ...arc, hero }).find((s) => s.kind === 'trap')?.note, hero).toMatch(/ full$/);
    }
  });

  it('a full box that is still cooling shows its countdown, not the greyed look', () => {
    const w = duel('pax' as CharacterId);
    plantAll(w, 'pax');
    const bar = createRenderView(w).actionBar(0);
    if (!bar?.trap) throw new Error('no trap');
    const slot = buildSlots({ ...bar, trap: { ...bar.trap, readyTick: bar.tick + 100 } }, DEFAULT_KEY_LABELS, { ...arc, hero: 'pax' }).find((s) => s.kind === 'trap');
    expect(slot?.note).toMatch(/ 2s$/);
    expect(slot?.disabled).toBe(false);
  });
});
