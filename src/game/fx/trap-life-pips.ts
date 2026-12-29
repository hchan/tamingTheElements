import type Phaser from 'phaser';
import {
  DEVIL_OWNER, FLUTTER_OWNER, GNARL_OWNER, MINION_HERO_ROWS, MINION_ROWS, SHELL_OWNER, TRAP_BOX_PX, TRAP_LIFE_TICKS, TRAP_VIEW_STRIDE,
  TrapKind, type RenderView,
} from '@core/index';
import { barSlotsOf, spotBesideBar } from '../hud/bar-spot';
import { localSideOf, localTwoOf } from '../platform/local-side';
import { paintMoteSwarm, paintSwarmTag } from './mote-swarm-paint';
import { TRAP_BLINK_TICKS, TRAP_COLORS, trapAlpha, trapPhase } from './trap-fx';
import { clamp01 } from '../views/pose-math';

/**
 * Trap life pips (archon-adept-summons slice B, view only): a small strip on the HUD with one draining pip per live trap of the
 * local side, reading the same `RenderArcade.traps` block the trap markers use. A pip is empty-outlined while the trap
 * arms, full once armed, drains with the remaining life and turns amber over the last TRAP_BLINK_TICKS (the urgency window of
 * `trapPhase`). Reduced motion: no pulse on the urgent pip. No new sim values.
 *
 * A Mote Swarm (`TrapKind.minion`) takes its life from its owner hero's minion row and reads as a column of dots, not a bar.
 * Both sides' swarms also get an arena layer in front of the fighters: the near motes of the cloud, and a tag above it
 * (`paintSwarmTag`: life left, and the side by shape).
 */
export interface TrapPip {
  readonly kind: number;
  /** 0..1 of the life left; 1 while arming (life has not started). */
  readonly frac: number;
  readonly arming: boolean;
  readonly urgent: boolean;
}

/**
 * Heroes whose own trap lives longer than its kind: a view copy of core's *_LIFE_TICKS (Ember Flutter, Dust Devil, Stone Shell,
 * Gnarlroot; trap-life-pips-sim.test.ts pins every hero on the sim).
 */
const HERO_LIFE_TICKS: Readonly<Record<string, number>> = { [FLUTTER_OWNER]: 200, [DEVIL_OWNER]: 200, [SHELL_OWNER]: 300, [GNARL_OWNER]: 300 };

/** Life ticks of the trap in a slot: the owner hero's own or else the kind's; a minion's row belongs to its owner hero. */
function lifeTicks(kind: number, owner: string): number | undefined {
  if (kind !== TrapKind.minion) return HERO_LIFE_TICKS[owner] ?? TRAP_LIFE_TICKS[kind];
  return MINION_ROWS[MINION_HERO_ROWS[owner] ?? 0]?.life || undefined;
}

/** One pip per live trap of `team`, in slot order (other teams and free slots are skipped). `owners` is the hero id per slot. */
export function pipFractions(traps: readonly number[], team: number, owners: readonly string[] = []): TrapPip[] {
  const out: TrapPip[] = [];
  for (let i = 0; (i + 1) * TRAP_VIEW_STRIDE <= traps.length; i++) {
    const [kind = 0, , , owner = 0, armLeft = 0, lifeLeft = 0] = traps.slice(i * TRAP_VIEW_STRIDE, (i + 1) * TRAP_VIEW_STRIDE);
    if (kind === 0 || owner !== team) continue;
    const total = lifeTicks(kind, owners[i] ?? '');
    if (total === undefined) continue; // no life entry (a minion whose owner has no row): nothing to drain, so no pip
    const arming = armLeft > 0;
    const frac = arming || total <= 0 ? 1 : clamp01(lifeLeft / total);
    out.push({ kind, frac, arming, urgent: !arming && lifeLeft <= TRAP_BLINK_TICKS });
  }
  return out;
}

const PIP_W = 10;
const PIP_H = 34;
const GAP = 6;
const AMBER = 0xe0a030;
/** Where the marks go in a view with no action bar (a replay): the lower left, where there is then nothing to cover. */
const X = 24;
const Y_BOTTOM = 700;
/** The swarm's front layer is in front of the fighters; its tag sits this far above the swarm's centre (over a hero's head). */
const FRONT_DEPTH = 2;
export const TAG_RISE = 128;

export function mountTrapLifePips(arena: Phaser.Scene, hud: Phaser.Scene, view: RenderView, reduceMotion: () => boolean): void {
  let g: Phaser.GameObjects.Graphics | undefined;
  let front: Phaser.GameObjects.Graphics | undefined;
  const drawSwarms = (traps: readonly number[], owners: readonly string[], reduced: boolean): void => {
    front?.clear();
    for (let i = 0; (i + 1) * TRAP_VIEW_STRIDE <= traps.length; i++) {
      const o = i * TRAP_VIEW_STRIDE;
      if (traps[o] !== TrapKind.minion) continue;
      const total = lifeTicks(TrapKind.minion, owners[i] ?? '');
      if (total === undefined) continue;
      const armLeft = traps[o + 4] ?? 0;
      const lifeLeft = traps[o + 5] ?? 0;
      const col = TRAP_COLORS[TrapKind.minion] ?? 0xffffff;
      const alpha = trapAlpha(armLeft, lifeLeft, view.tick, reduced);
      front ??= arena.add.graphics().setDepth(FRONT_DEPTH);
      const cx = (traps[o + 1] ?? 0) + TRAP_BOX_PX / 2;
      const cy = (traps[o + 2] ?? 0) + TRAP_BOX_PX / 2;
      paintMoteSwarm(front, front, cx, cy, trapPhase(armLeft, lifeLeft, view.tick, reduced), alpha, col, true);
      paintSwarmTag(front, cx, cy - TAG_RISE, (traps[o + 3] ?? 0) !== localSideOf(arena), armLeft > 0 ? 1 : lifeLeft / total, col, Math.min(1, alpha + 0.1));
    }
  };
  const spotFor = (traps: readonly number[], team: number, owners: readonly string[], second: boolean): { x: number; bottom: number } | undefined =>
    spotBesideBar(barSlotsOf(arena, second), pipFractions(traps, team, owners).length * (PIP_W + GAP) - GAP + 2);
  const drawMarks = (pips: ReturnType<typeof pipFractions>, at: { x: number; bottom: number }, reduced: boolean): void => {
    pips.forEach((p, i) => {
      const x = at.x + i * (PIP_W + GAP);
      const col = p.urgent ? AMBER : (TRAP_COLORS[p.kind] ?? 0xffffff);
      const pulse = p.urgent && !reduced && Math.floor(view.tick / 5) % 2 === 1 ? 0.55 : 1;
      g?.fillStyle(0x0a0806, 0.7).fillRect(x - 1, at.bottom - PIP_H - 1, PIP_W + 2, PIP_H + 2);
      if (p.arming) {
        g?.lineStyle(1.5, col, 0.6).strokeRect(x, at.bottom - PIP_H, PIP_W, PIP_H);
        return;
      }
      const h = Math.max(1, Math.round(PIP_H * p.frac));
      if (p.kind === TrapKind.minion) {
        g?.fillStyle(col, 0.9 * pulse);
        for (let d = 0; d < Math.ceil(h / (PIP_W + 2)); d++) g?.fillCircle(x + PIP_W / 2, at.bottom - PIP_W / 2 - d * (PIP_W + 2), PIP_W / 2);
        return;
      }
      g?.fillStyle(col, 0.9 * pulse).fillRect(x, at.bottom - h, PIP_W, h);
    });
  };
  const draw = (): void => {
    const ar = view.arcade();
    if (!ar) return;
    g ??= hud.add.graphics().setDepth(5);
    g.clear();
    const reduced = reduceMotion();
    drawSwarms(ar.traps, ar.trapOwner, reduced);
    if (!localTwoOf(arena)) {
      drawMarks(pipFractions(ar.traps, localSideOf(arena), ar.trapOwner), spotFor(ar.traps, localSideOf(arena), ar.trapOwner, false) ?? { x: X, bottom: Y_BOTTOM }, reduced);
      return;
    }
    // Two players: each one's marks beside their own bar; none for Player 2 while that bar is off the screen.
    const own = spotFor(ar.traps, 0, ar.trapOwner, false) ?? { x: X, bottom: Y_BOTTOM };
    drawMarks(pipFractions(ar.traps, 0, ar.trapOwner), own, reduced);
    const other = spotFor(ar.traps, 1, ar.trapOwner, true);
    if (other) drawMarks(pipFractions(ar.traps, 1, ar.trapOwner), other, reduced);
  };
  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    g?.destroy();
    front?.destroy();
    g = undefined;
    front = undefined;
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
}
