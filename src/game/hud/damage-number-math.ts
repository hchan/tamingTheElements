/** Pure damage-number and combo-readout math of the Arcade HUD (no Phaser, no DOM); arcade-hud.ts re-exports it. */

export const NUMBER_SLOTS = 16;
export const NUMBER_MS = 560;
/** Longest a damage number waits while the TAG! call shows (about the call's 0.4 s), so both stay readable. */
export const NUMBER_CALL_HOLD_MS = 400;
export const NUMBER_RISE_PX = 24;
/** Offsets (px) of consecutive numbers, cycled by slot. */
export const NUMBER_FAN: readonly (readonly [number, number])[] = [[0, 0], [-46, -14], [46, -14], [0, -30]];
/** Hits landing within this many ms of a number's spawn, within NUMBER_MERGE_PX of its spot, add into it instead of spawning another. */
export const NUMBER_MERGE_MS = 140;
export const NUMBER_MERGE_PX = 70;
/** At most this many numbers stay live around one fighter; past that the oldest of them is reused. */
export const NUMBERS_PER_FIGHTER = 4;
/** Opacity factor of the damage numbers while a round banner (K.O., PERFECT, ...) is up: they stay readable but the caption wins. */
export const NUMBER_BANNER_ALPHA = 0.4;
/** Combos show from this many hits; the last count stays up this long after the combo ends. */
export const COMBO_MIN_HITS = 2;
export const COMBO_HOLD_MS = 1000;
export const COMBO_POP_MS = 200;
/** Peak pop (estimate from feel, not measured; was 0.4). With the 1 - t^2 settle the scale-time integral stays 0.2 (the old linear 0.4 gave 0.4 * 1/2): same dwell, 25% lower peak, fewer collisions. */
export const COMBO_POP_SCALE = 0.3;
export const COMBO_MILESTONES: readonly number[] = [3, 5, 8];

export interface DamageNumber {
  live: boolean;
  /** Bumped on every spawn, so the view re-renders the text only when the slot was reused. */
  serial: number;
  x: number;
  y: number;
  amount: number;
  /** Combo-scaled (greyed and smaller). */
  scaled: boolean;
  counter: boolean;
  age: number;
  /** Ms this number has been held back (age frozen, drawn hidden) while the TAG! call showed; at most NUMBER_CALL_HOLD_MS. */
  held: number;
  /** The fighter who was hit (-1 unknown); only their hits add into this number. */
  owner: number;
  /** Spawn spot before the fan offset (clusters hits per fighter). */
  ox: number;
  oy: number;
}

export interface ComboShown {
  /** Hits shown (0 = hidden). */
  hits: number;
  damage: number;
  /** Ms left before a finished combo disappears. */
  hold: number;
  /** Ms since the last milestone pop. */
  pop: number;
  /** The combo is still running this update (false during the fade-out hold). */
  live: boolean;
  /** Bumped when a combo restarts or its victim changes, so the view can jump instead of easing from the old spot. */
  serial: number;
  /** Entity id of the victim the anchor follows (-1 = none yet). */
  victim: number;
  /** Victim head (x, y) and number lane centre x in Arcade px; only meaningful while `anchored`. */
  ax: number;
  ay: number;
  laneX: number;
  /** An anchor was fed this frame or earlier in this combo; frozen during the fade-out hold and after a KO. */
  anchored: boolean;
}

/** Upward offset of a number at `age` ms; reduced motion fades it in place. */
export function numberRise(age: number, reduced: boolean): number {
  return reduced ? 0 : -NUMBER_RISE_PX * Math.min(1, age / NUMBER_MS);
}

/** Opacity of a number: full for the first half, then a fade. */
export function numberAlpha(age: number): number {
  const half = NUMBER_MS / 2;
  return age <= half ? 1 : Math.max(0, 1 - (age - half) / half);
}

/** Whole points, at least 1 for any real damage; a counter hit says so in words. */
export function numberLabel(amount: number, counter: boolean): string {
  const v = amount > 0 ? Math.max(1, Math.round(amount)) : 0;
  return counter ? `${String(v)} COUNTER` : String(v);
}

export function comboLabel(hits: number, damage: number): string {
  return `${String(hits)} HITS\n${String(Math.round(damage))} DMG`;
}

/** Scale of the combo text: a pop at the 3/5/8 milestones that settles over COMBO_POP_MS; none with reduced motion. */
export function comboScale(c: ComboShown, reduced: boolean): number {
  if (reduced || c.pop >= COMBO_POP_MS) return 1;
  const t = c.pop / COMBO_POP_MS;
  return 1 + COMBO_POP_SCALE * (1 - t * t);
}

/** Opacity of the combo text: fades over the last 300 ms of the hold after the combo ends. */
export function comboAlpha(c: ComboShown): number {
  return Math.min(1, c.hold / 300);
}

export interface HudRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Maps a world point to HUD (screen) space: both cameras cover the whole canvas, so the map is linear. `from` is the Arena
 * camera's world view (built from scroll and zoom, not the lagging `worldView`), `to` the HUD frame (1280x720). `out` is filled.
 */
export function projectToHud(x: number, y: number, from: HudRect, to: HudRect, out: { x: number; y: number }): { x: number; y: number } {
  out.x = to.x + ((x - from.x) / from.w) * to.w;
  out.y = to.y + ((y - from.y) / from.h) * to.h;
  return out;
}

/** Margin (px) a damage number keeps from the frame sides. */
export const NUMBER_MARGIN = 16;
/** Lowest y of the top HUD band (bars, chips, pips; the combo only on touch screens, where it keeps its top slot) and highest y of the action bar a number may use. */
export const NUMBER_TOP = 120;
const NUMBER_BOTTOM = 632;
/** A number slides sideways at most this far to clear a rect; further, it drops under the rect. */
export const NUMBER_MAX_SLIDE = 120;

/**
 * Keeps a damage number (centre `cx`, bottom `bottomY`, `halfW` x `h`) on screen: inside the frame sides, below the HUD band,
 * above the action bar, and clear of any `avoid` rect (the combo readout) by sliding towards the screen centre.
 */
export function clampNumber(cx: number, bottomY: number, halfW: number, h: number, frame: HudRect, avoid: readonly HudRect[]): { x: number; y: number } {
  const lo = frame.x + NUMBER_MARGIN + halfW;
  const hi = frame.x + frame.w - NUMBER_MARGIN - halfW;
  const clampX = (v: number): number => (lo > hi ? frame.x + frame.w / 2 : Math.min(hi, Math.max(lo, v)));
  let y = Math.min(frame.y + frame.h - 88, Math.max(NUMBER_TOP + h, bottomY));
  let x = clampX(cx);
  const centre = frame.x + frame.w / 2;
  for (const r of avoid) {
    const hit = (): boolean => x + halfW > r.x && x - halfW < r.x + r.w && y > r.y && y - h < r.y + r.h;
    if (!hit()) continue;
    const want = x < centre ? r.x + r.w + halfW : r.x - halfW;
    if (Math.abs(want - x) > NUMBER_MAX_SLIDE) {
      // Too far to slide: drop the number under the rect instead (still above the action bar).
      y = Math.min(NUMBER_BOTTOM, r.y + r.h + h);
      continue;
    }
    x = clampX(want);
  }
  return { x, y };
}

/** True while a damage number is held back for the TAG! call (see ArcadeHudModel.callUp): it is not drawn yet. */
export function numberHeld(n: { age: number; held: number }, callUp: boolean): boolean {
  return callUp && n.age === 0 && n.held < NUMBER_CALL_HOLD_MS;
}

/** Gap (px) a damage number keeps from a pop, a call-out or another number (sideways from a number it keeps `numberGapX`). */
export const NUMBER_POP_GAP = 8;

/** Sideways gap per px of box height: a box is about 1.15 times its font size and Georgia Bold digits are 0.49 to 0.70 of the size. */
export const DIGIT_GAP_PER_HEIGHT = 0.6;

/** Sideways gap (px) between two damage numbers of box heights `h1` and `h2`: about a digit of their mean size, or "30" "109" reads as "30109". */
export function numberGapX(h1: number, h2: number): number {
  return Math.max(NUMBER_POP_GAP, (DIGIT_GAP_PER_HEIGHT * (h1 + h2)) / 2);
}

/** An obstacle of `clearOfPops`; `number` marks one that shows digits (a pop, a gold or a placed number), not a word call-out. */
export interface NumberObstacle extends HudRect {
  readonly number?: boolean;
}

/**
 * Moves a damage number (centre x, bottom y, half width, height; HUD px) off every obstacle (a live pop, a call-out, or a number
 * already placed this frame) to the nearer free side, a tie going toward the frame centre; if neither side fits in the frame,
 * above the obstacle. At most 3 passes over the first `count` obstacles, then any obstacle still overlapped is cleared by lifting above it. Pure; writes and returns `out`.
 */
export function clearOfPops(cx: number, bottomY: number, halfW: number, h: number, frame: HudRect, obstacles: readonly NumberObstacle[], count: number, out: { x: number; y: number }): { x: number; y: number } {
  const lo = frame.x + NUMBER_MARGIN + halfW;
  const hi = frame.x + frame.w - NUMBER_MARGIN - halfW;
  const centre = frame.x + frame.w / 2;
  // Solve from the spot that is drawn: a number above the HUD band is floored to it, so it must be spaced there.
  const floor = NUMBER_TOP + h;
  let x = cx;
  let y = Math.max(bottomY, floor);
  const gapOf = (r: NumberObstacle): number => (r.number ? numberGapX(h, r.h) : NUMBER_POP_GAP);
  const onIt = (r: NumberObstacle): boolean => x + halfW + gapOf(r) > r.x && x - halfW - gapOf(r) < r.x + r.w && y + NUMBER_POP_GAP > r.y && y - h - NUMBER_POP_GAP < r.y + r.h;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (let i = 0; i < count; i++) {
      const r = obstacles[i];
      if (!r || !onIt(r)) continue;
      const left = r.x - gapOf(r) - halfW;
      const right = r.x + r.w + gapOf(r) + halfW;
      const dl = x - left;
      const dr = right - x;
      const preferLeft = dl === dr ? x > centre : dl < dr;
      const first = preferLeft ? left : right;
      const second = preferLeft ? right : left;
      if (first >= lo && first <= hi) x = first;
      else if (second >= lo && second <= hi) x = second;
      else y = r.y - NUMBER_POP_GAP;
      moved = true;
    }
    if (!moved) break;
  }
  // Ping-pong guard: if the passes ran out while still on an obstacle (a gap narrower than the number), lift above it. Each lift only
  // moves up, so `count` rounds are enough to clear every obstacle.
  for (let round = 0; round < count; round++) {
    let lifted = false;
    for (let i = 0; i < count; i++) {
      const r = obstacles[i];
      if (r && onIt(r)) {
        y = r.y - NUMBER_POP_GAP;
        lifted = true;
      }
    }
    if (!lifted) break;
  }
  // A number may not go above the HUD band: with no room up there it drops under whatever is in the way instead.
  if (y < floor) {
    y = floor;
    for (let round = 0; round < count; round++) {
      let dropped = false;
      for (let i = 0; i < count; i++) {
        const r = obstacles[i];
        if (r && onIt(r)) {
          y = r.y + r.h + NUMBER_POP_GAP + h;
          dropped = true;
        }
      }
      if (!dropped) break;
    }
    // Obstacles from the HUD band to the action bar: stay just under the band (overlap beats leaving the frame).
    if (y > NUMBER_BOTTOM) y = floor;
  }
  out.x = x;
  out.y = y;
  return out;
}

/** The part of a camera's `view` (world px) a new number may be moved into: below the HUD band, above the action bar, inside the sides. */
export function numberBounds(view: HudRect, frameW: number, frameH: number): HudRect {
  const sx = view.w / frameW;
  const sy = view.h / frameH;
  return { x: view.x + NUMBER_MARGIN * sx, y: view.y + NUMBER_TOP * sy, w: view.w - 2 * NUMBER_MARGIN * sx, h: (NUMBER_BOTTOM - NUMBER_TOP) * sy };
}

/**
 * Where a new number (centre `cx`, `cy`, size `w` x `h`) goes so it does not read as one with a box of `trigger`: the nearest spot left,
 * right, above or below a box of `taken` that keeps `numberGapX` from all of them and stays inside `bounds`. The spot asked for when it
 * clears every `trigger` box, or when nothing fits.
 */
export function spaceNumber(cx: number, cy: number, w: number, h: number, trigger: readonly HudRect[], taken: readonly HudRect[], bounds: HudRect): { x: number; y: number } {
  const clear = (x: number, y: number, r: HudRect): boolean => {
    const g = numberGapX(h, r.h);
    return x + w / 2 + g <= r.x || x - w / 2 - g >= r.x + r.w || y + h / 2 <= r.y || y - h / 2 >= r.y + r.h;
  };
  let best = { x: cx, y: cy };
  if (trigger.every((r) => clear(cx, cy, r))) return best;
  let cost = Infinity;
  for (const r of taken) {
    const g = numberGapX(h, r.h);
    const spots = [[r.x - g - w / 2, cy], [r.x + r.w + g + w / 2, cy], [cx, r.y - h / 2], [cx, r.y + r.h + h / 2]] as const;
    for (const [x, y] of spots) {
      const d = Math.abs(x - cx) + Math.abs(y - cy);
      if (d >= cost || x - w / 2 < bounds.x || x + w / 2 > bounds.x + bounds.w || y - h / 2 < bounds.y || y + h / 2 > bounds.y + bounds.h) continue;
      if (!taken.every((o) => clear(x, y, o))) continue;
      best = { x, y };
      cost = d;
    }
  }
  return best;
}
