/**
 * Pure model of the dash-cancel window (view only, no Phaser, no sim state): a dash within DASH_CANCEL_TICKS of the team's
 * last confirmed hit ends melee recovery (core/data/arcade.ts, systems/arcade/dash.ts). The view cannot read `confirmTick`,
 * so the tracker infers a confirmed hit from the team's combo count rising or restarting. An estimate for a Training
 * indicator, not a sim trace. LINK_WINDOW_TICKS is the core DASH_CANCEL_TICKS, so the window cannot drift from the sim.
 */
import { DASH_CANCEL_TICKS } from '@core/index';

export const LINK_WINDOW_TICKS = DASH_CANCEL_TICKS;

interface CancelWindow {
  /** True while a dash would still cancel recovery. */
  readonly open: boolean;
  /** Ticks left in the window (0 when closed). */
  readonly left: number;
  /** Fraction of the window left, 0..1, for a shrinking bar. */
  readonly fraction: number;
}

export const CLOSED_WINDOW: CancelWindow = { open: false, left: 0, fraction: 0 };

/** Remembers the tick of each team's last confirmed hit; feed it `RenderArcade.gameTick` and `comboHits[team]` every frame. */
export class CancelWindowTracker {
  private readonly lastHits: [number, number] = [0, 0];
  private readonly hitTick: [number, number] = [-1, -1];

  constructor(private readonly windowTicks: number = LINK_WINDOW_TICKS) {}

  /** A hit is confirmed when the combo count goes up, or restarts at 1 after a drop; a count of 0 clears the window. */
  update(team: 0 | 1, gameTick: number, comboHits: number): CancelWindow {
    const prev = this.lastHits[team];
    this.lastHits[team] = comboHits;
    if (comboHits === 0) this.hitTick[team] = -1;
    else if (comboHits !== prev) this.hitTick[team] = gameTick;
    const at = this.hitTick[team];
    if (at < 0) return CLOSED_WINDOW;
    const left = this.windowTicks - (gameTick - at);
    if (left < 0) return CLOSED_WINDOW;
    return { open: true, left, fraction: this.windowTicks === 0 ? 0 : left / this.windowTicks };
  }

  reset(): void {
    this.lastHits[0] = this.lastHits[1] = 0;
    this.hitTick[0] = this.hitTick[1] = -1;
  }
}

/** Text for the indicator: "Cancel 7" while open, empty when closed. */
export function cancelWindowText(w: CancelWindow): string {
  return w.open ? `Cancel ${String(w.left)}` : '';
}
