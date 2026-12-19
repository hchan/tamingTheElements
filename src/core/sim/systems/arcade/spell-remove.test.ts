import { describe, expect, it } from 'vitest';
import { MAGIC_REGEN, MAGIC_SPELLS, MagicSpell, REMOVE_RANGE } from '../../../data/arcade-magic';
import { TRAP_BOX_PX, TrapKind, TrapReason } from '../../../data/arcade-traps';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { Press, pending } from './buffer';
import { skipIntro } from './round-testkit';

const M = ARCADE_TEAM_BASE + ArcadeT.magic;

function duel(withMagic: boolean): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 168, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('eternal-void'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[1] = 900; w.state.y[1] = 300;
  w.state.hp[0] = 100_000; w.state.hp[1] = 100_000;
  if (withMagic) w.state.arcade[M] = 3000;
  return w;
}
const pool = (w: SimWorld): number => w.state.arcade[M] ?? 0;
const of = (evs: readonly SimEvent[], k: number): SimEvent[] => evs.filter((e) => e.kind === k);
const base = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;
/**
 * Places a trap whose CENTRE is at the caster's centre plus (x - 300, y - 300): the caster stands at (300, 300), so the
 * x, y arguments read as if both were points, and Remove measures centre to centre. Far-future timers so the trap pass
 * leaves the entry alone (never armed, never expiring).
 */
function put(w: SimWorld, slot: number, team: number, x: number, y: number): void {
  const b = base(slot);
  const a = w.state.arcade;
  const half = Math.trunc(TRAP_BOX_PX / 2);
  const tx = x + Math.trunc((w.state.w[0] ?? 0) / 2) - half;
  const ty = y + Math.trunc((w.state.h[0] ?? 0) / 2) - half;
  a[b + TrapF.kind] = TrapKind.puddle; a[b + TrapF.x] = tx; a[b + TrapF.y] = ty; a[b + TrapF.team] = team;
  a[b + TrapF.armAt] = now(w.state) + 100_000; a[b + TrapF.endAt] = now(w.state) + 100_000; a[b + TrapF.owner] = team;
}
const live = (w: SimWorld, slot: number): boolean => (w.state.arcade[base(slot) + TrapF.kind] ?? 0) !== 0;

describe('Remove (M5)', () => {
  it('removes the nearest foe entry, spends 1000, locks 100, emits the doused trap event', () => {
    const w = duel(true);
    put(w, 0, 1, 500, 300); put(w, 2, 1, 360, 320); put(w, 3, 1, 380, 340);
    const g = now(w.state);
    const evs = step(w, [Cmd.elemental, 0]);
    expect(live(w, 2)).toBe(false);
    expect(live(w, 0) && live(w, 3)).toBe(true);
    const t = of(evs, SimEventKind.trapTriggered);
    expect(t).toHaveLength(1);
    expect(JSON.stringify(t[0])).toContain(`"reason":${String(TrapReason.doused)}`);
    expect(of(evs, SimEventKind.elementalCast)).toHaveLength(1);
    expect(pool(w)).toBeGreaterThanOrEqual(3000 - MAGIC_SPELLS[MagicSpell.Remove].cost);
    expect(pool(w)).toBeLessThanOrEqual(3000 - MAGIC_SPELLS[MagicSpell.Remove].cost + MAGIC_REGEN);
    expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(g + MAGIC_SPELLS[MagicSpell.Remove].lockTicks);
    expect(pending(w.state, 0, Press.elemental)).toBe(false);
  });

  it('a tie goes to the lowest index', () => {
    const w = duel(true);
    put(w, 3, 1, 400, 300); put(w, 1, 1, 300, 400); put(w, 2, 1, 200, 400);
    step(w, [Cmd.elemental, 0]);
    expect(live(w, 1)).toBe(false);
    expect(live(w, 2) && live(w, 3)).toBe(true);
  });

  it('keeps own traps even when nearer, and takes a foe entry at exactly the range edge', () => {
    const w = duel(true);
    put(w, 0, 0, 310, 300); put(w, 2, 1, 300 + REMOVE_RANGE, 300);
    step(w, [Cmd.elemental, 0]);
    expect(live(w, 0)).toBe(true);
    expect(live(w, 2)).toBe(false);
  });

  it('refuses without a foe entry in range: nothing spent, no lock, press kept', () => {
    for (const setup of [(w: SimWorld) => { put(w, 1, 0, 310, 300); }, (w: SimWorld) => { put(w, 1, 1, 301 + REMOVE_RANGE, 300); }, () => undefined]) {
      const w = duel(true);
      setup(w);
      const evs = step(w, [Cmd.elemental, 0]);
      expect(of(evs, SimEventKind.elementalCast)).toHaveLength(0);
      expect(of(evs, SimEventKind.trapTriggered)).toHaveLength(0);
      expect(pool(w)).toBeGreaterThanOrEqual(3000);
      expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(0);
      expect(pending(w.state, 0, Press.elemental)).toBe(true);
    }
  });

  it('a short pool refuses with the trap kept', () => {
    const w = duel(true);
    put(w, 1, 1, 400, 300);
    w.state.arcade[M] = 0;
    expect(of(step(w, [Cmd.elemental, 0]), SimEventKind.elementalCast)).toHaveLength(0);
    expect(live(w, 1)).toBe(true);
    expect(w.state.arcade[ArcadeE.elemReadyAt]).toBe(0);
  });

  it('flag off: void has no elemental, the trap stays, identical across runs', () => {
    const run = (): { evs: string; w: SimWorld } => {
      const w = duel(false);
      put(w, 1, 1, 400, 300);
      const out: SimEvent[] = [];
      for (const c of [Cmd.elemental, 0, 0]) out.push(...step(w, [c, 0]));
      return { evs: JSON.stringify(out), w };
    };
    const a = run();
    expect(a.evs).toBe(run().evs);
    expect(live(a.w, 1)).toBe(true);
    expect(a.evs).not.toContain(`"kind":${String(SimEventKind.elementalCast)}`);
    expect(pool(a.w)).toBe(0);
  });
});
