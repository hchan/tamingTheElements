import type Phaser from 'phaser';
import { TRAP_LIFE_TICKS, TRAP_VIEW_STRIDE, type RenderView } from '@core/index';
import { TRAP_BLINK_TICKS, TRAP_COLORS } from './trap-fx';
import { clamp01 } from '../views/pose-math';

/**
 * Trap life pips (archon-adept-summons slice B, view only): a small strip on the HUD with one draining pip per live trap of the
 * own side (team 0), reading the same `RenderArcade.traps` block the trap markers use. A pip is empty-outlined while the trap
 * arms, full once armed, drains with the remaining life and turns amber over the last TRAP_BLINK_TICKS (the urgency window of
 * `trapPhase`). Reduced motion: no pulse on the urgent pip. No new sim values.
 */
export interface TrapPip {
  readonly kind: number;
  /** 0..1 of the life left; 1 while arming (life has not started). */
  readonly frac: number;
  readonly arming: boolean;
  readonly urgent: boolean;
}

/** One pip per live trap of `team`, in slot order (other teams and free slots are skipped). */
export function pipFractions(traps: readonly number[], team: number): TrapPip[] {
  const out: TrapPip[] = [];
  for (let i = 0; (i + 1) * TRAP_VIEW_STRIDE <= traps.length; i++) {
    const [kind = 0, , , owner = 0, armLeft = 0, lifeLeft = 0] = traps.slice(i * TRAP_VIEW_STRIDE, (i + 1) * TRAP_VIEW_STRIDE);
    if (kind === 0 || owner !== team) continue;
    const total = TRAP_LIFE_TICKS[kind];
    if (total === undefined) continue; // no life entry (minion, kind 6): nothing to drain, so no pip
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
const X = 24;
const Y_BOTTOM = 700;

export function mountTrapLifePips(arena: Phaser.Scene, hud: Phaser.Scene, view: RenderView, reduceMotion: () => boolean): void {
  let g: Phaser.GameObjects.Graphics | undefined;
  const draw = (): void => {
    const ar = view.arcade();
    if (!ar) return;
    g ??= hud.add.graphics().setDepth(5);
    g.clear();
    const reduced = reduceMotion();
    pipFractions(ar.traps, 0).forEach((p, i) => {
      const x = X + i * (PIP_W + GAP);
      const col = p.urgent ? AMBER : (TRAP_COLORS[p.kind] ?? 0xffffff);
      const pulse = p.urgent && !reduced && Math.floor(view.tick / 5) % 2 === 1 ? 0.55 : 1;
      g?.fillStyle(0x0a0806, 0.7).fillRect(x - 1, Y_BOTTOM - PIP_H - 1, PIP_W + 2, PIP_H + 2);
      if (p.arming) {
        g?.lineStyle(1.5, col, 0.6).strokeRect(x, Y_BOTTOM - PIP_H, PIP_W, PIP_H);
        return;
      }
      const h = Math.max(1, Math.round(PIP_H * p.frac));
      g?.fillStyle(col, 0.9 * pulse).fillRect(x, Y_BOTTOM - h, PIP_W, h);
    });
  };
  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    g?.destroy();
    g = undefined;
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
}
