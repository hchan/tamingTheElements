import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN_TICKS, ELEMENTAL_COOLDOWN_TICKS, SUPPORT_HEAL_COOLDOWN_TICKS } from '../../../data/arcade';
import { MAGIC_REGEN, MAGIC_SPELLS, MagicSpell } from '../../../data/arcade-magic';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_TEAM_BASE, ArcadeE, ArcadeT } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { Press, pending } from './buffer';
import { skipIntro } from './round-testkit';
import { supportReadyAt } from './support';

const M = ARCADE_TEAM_BASE + ArcadeT.magic;

function duel(p1: string[], withMagic: boolean, foe = 'pax'): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 168, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: [{ character: characterId(foe), xp: 1 }],
  }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[p1.length] = 900; w.state.y[p1.length] = 300;
  w.state.hp[0] = 100_000;
  return w;
}
const pool = (w: SimWorld): number => w.state.arcade[M] ?? 0;
const setPool = (w: SimWorld, v: number): void => { w.state.arcade[M] = v; };
const of = (evs: readonly SimEvent[], k: number): SimEvent[] => evs.filter((e) => e.kind === k);
/** Pool change of one step equals -cost plus at most this tick's regen. */
const spent = (before: number, after: number, cost: number): boolean => after >= before - cost && after <= before - cost + MAGIC_REGEN;
const hurtBench = (w: SimWorld): void => { w.state.hp[1] = 50; w.state.restCap[1] = w.state.maxHp[1] ?? 1000; };

describe('magic spend gates (M3)', () => {
  it('self Cleanse spends its cost and uses the table lock instead of the 500-tick cooldown', () => {
    const w = duel(['sindarosa'], true);
    setPool(w, 1000);
    const g = now(w.state);
    const evs = step(w, [Cmd.cleanse, 0]);
    expect(of(evs, SimEventKind.cleanse)).toHaveLength(1);
    expect(spent(1000, pool(w), MAGIC_SPELLS[MagicSpell.Cleanse].cost)).toBe(true);
    expect(w.state.arcade[ArcadeE.cleanseReadyAt]).toBe(g + MAGIC_SPELLS[MagicSpell.Cleanse].lockTicks);
  });

  it('a short pool refuses Cleanse: nothing spent, no event, no lock, and the press stays buffered', () => {
    const w = duel(['sindarosa'], true);
    setPool(w, 500);
    const evs = step(w, [Cmd.cleanse, 0]);
    expect(of(evs, SimEventKind.cleanse)).toHaveLength(0);
    expect(pool(w)).toBeLessThanOrEqual(500 + MAGIC_REGEN);
    expect(pool(w)).toBeGreaterThanOrEqual(500);
    expect(w.state.arcade[ArcadeE.cleanseReadyAt]).toBe(0);
    expect(pending(w.state, 0, Press.cleanse)).toBe(true);
    setPool(w, 1000); // the kept press casts once the pool allows, with no new input
    expect(of(step(w, [0, 0]), SimEventKind.cleanse)).toHaveLength(1);
  });

  it('Ember, Gale and Stoneskin each spend their table cost and use their table lock; a short pool refuses', () => {
    const spells = { sindarosa: MagicSpell.Ember, cyclonius: MagicSpell.Gale, pax: MagicSpell.Stoneskin };
    for (const hero of ['sindarosa', 'cyclonius', 'pax'] as const) {
      const w = duel([hero], true, hero === 'pax' ? 'sindarosa' : 'pax');
      const cost = MAGIC_SPELLS[spells[hero]].cost;
      setPool(w, cost - 10);
      expect(of(step(w, [Cmd.elemental, 0]), SimEventKind.elementalCast)).toHaveLength(0);
      expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(0);
      expect(pending(w.state, 0, Press.elemental)).toBe(true);
      setPool(w, cost);
      const g = now(w.state);
      expect(of(step(w, [0, 0]), SimEventKind.elementalCast)).toHaveLength(1);
      expect(spent(cost, pool(w), cost)).toBe(true);
      expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(g + MAGIC_SPELLS[spells[hero]].lockTicks);
    }
  });

  it('Ember costs 1000 with a 750-tick lock (retune magic-ember-retune-1223: 2000 cost fiara -6.4 pp with magic on)', () => {
    expect(MAGIC_SPELLS[MagicSpell.Ember]).toEqual({ cost: 1000, lockTicks: 750 });
  });

  it('Cyclonius casts Gale from exactly one orb (magic-gale-cost-retune-1224: refused at the old 2000)', () => {
    const w = duel(['cyclonius'], true);
    setPool(w, 1000);
    expect(of(step(w, [Cmd.elemental, 0]), SimEventKind.elementalCast)).toHaveLength(1);
    expect(spent(1000, pool(w), 1000)).toBe(true);
  });

  it('Gale costs 1000 with a 1750-tick lock: with a full pool a second Gale is refused until then', () => {
    expect(MAGIC_SPELLS[MagicSpell.Gale]).toEqual({ cost: 1000, lockTicks: 1750 });
    const w = duel(['cyclonius'], true, 'pax');
    setPool(w, 10_000);
    expect(of(step(w, [Cmd.elemental, 0]), SimEventKind.elementalCast)).toHaveLength(1);
    const first = now(w.state) - 1;
    let casts = 0;
    while (now(w.state) < first + 1750 - 1) {
      setPool(w, 10_000);
      w.state.hp[0] = 100_000;
      casts += of(step(w, [(now(w.state) & 1) ? Cmd.elemental : 0, 0]), SimEventKind.elementalCast).length;
    }
    expect(casts).toBe(0);
    setPool(w, 10_000);
    let later = 0;
    for (let i = 0; i < 8; i++) { setPool(w, 10_000); later += of(step(w, [(i & 1) ? 0 : Cmd.elemental, 0]), SimEventKind.elementalCast).length; }
    expect(later).toBeGreaterThanOrEqual(1);
  });

  it('Stoneskin costs 1000 with a 1750-tick lock: a second cast is refused until then', () => {
    expect(MAGIC_SPELLS[MagicSpell.Stoneskin]).toEqual({ cost: 1000, lockTicks: 1750 });
    const w = duel(['pax'], true, 'sindarosa');
    setPool(w, 10_000);
    expect(of(step(w, [Cmd.elemental, 0]), SimEventKind.elementalCast)).toHaveLength(1);
    const first = now(w.state) - 1;
    let casts = 0;
    while (now(w.state) < first + 1750 - 1) {
      setPool(w, 10_000);
      w.state.hp[0] = 100_000;
      casts += of(step(w, [(now(w.state) & 1) ? Cmd.elemental : 0, 0]), SimEventKind.elementalCast).length;
    }
    expect(casts).toBe(0);
    let later = 0;
    for (let i = 0; i < 8; i++) { setPool(w, 10_000); later += of(step(w, [(i & 1) ? 0 : Cmd.elemental, 0]), SimEventKind.elementalCast).length; }
    expect(later).toBeGreaterThanOrEqual(1);
  });

  it('partner Cleanse: spends before the support pool; refusal leaves the pool and press untouched', () => {
    const w = duel(['sindarosa', 'cyclonius'], true);
    setPool(w, 500);
    expect(of(step(w, [Cmd.cleanse | Cmd.down, 0]), SimEventKind.cleanse)).toHaveLength(0);
    expect(supportReadyAt(w.state, 0)).toBe(0);
    expect(w.state.arcade[ArcadeE.cleanseReadyAt]).toBe(0);
    expect(pending(w.state, 0, Press.cleanse)).toBe(true);
    setPool(w, 1000);
    const g = now(w.state);
    expect(of(step(w, [Cmd.down, 0]), SimEventKind.cleanse)).toHaveLength(1);
    expect(spent(1000, pool(w), MAGIC_SPELLS[MagicSpell.PartnerCleanse].cost)).toBe(true);
    expect(supportReadyAt(w.state, 0)).toBe(g + CLEANSE_COOLDOWN_TICKS);
  });

  it('bench Heal: spends before the support pool; refusal keeps hp, pool and press', () => {
    const w = duel(['sindarosa', 'cyclonius'], true);
    hurtBench(w);
    setPool(w, 500);
    step(w, [Cmd.elemental | Cmd.down, 0]);
    expect(w.state.hp[1]).toBe(50);
    expect(supportReadyAt(w.state, 0)).toBe(0);
    expect(pending(w.state, 0, Press.elemental)).toBe(true);
    setPool(w, 1000);
    const g = now(w.state);
    step(w, [Cmd.down, 0]);
    expect(w.state.hp[1]).toBeGreaterThan(50);
    expect(spent(1000, pool(w), MAGIC_SPELLS[MagicSpell.Heal].cost)).toBe(true);
    expect(supportReadyAt(w.state, 0)).toBe(g + SUPPORT_HEAL_COOLDOWN_TICKS);
  });

  it('flag off: today\'s cooldowns, no spend, pool stays 0, and two runs agree event for event', () => {
    const run = (): { evs: string; w: SimWorld } => {
      const w = duel(['sindarosa', 'cyclonius'], false);
      hurtBench(w);
      const out: SimEvent[] = [];
      const script = [Cmd.cleanse, 0, Cmd.elemental, 0, Cmd.cleanse | Cmd.down, 0, Cmd.elemental | Cmd.down, 0];
      for (const c of script) out.push(...step(w, [c, 0]));
      return { evs: JSON.stringify(out), w };
    };
    const a = run();
    expect(a.evs).toBe(run().evs);
    expect(pool(a.w)).toBe(0);
    const w = duel(['sindarosa'], false);
    const g = now(w.state);
    step(w, [Cmd.cleanse, 0]);
    expect(w.state.arcade[ArcadeE.cleanseReadyAt]).toBe(g + CLEANSE_COOLDOWN_TICKS);
    step(w, [Cmd.elemental, 0]);
    expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(g + 1 + (ELEMENTAL_COOLDOWN_TICKS[1] ?? 0));
  });
});
