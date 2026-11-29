import { METER_BAR, METER_BARS } from '@core/index';

/**
 * Pure Arcade HUD model (no Phaser): pooled floating damage numbers, the per-team combo counter and the hyper meter
 * (docs/FUN-DESIGN.md section 3). The Arena feeds it and ages it while the sim runs; the Hud scene only draws it.
 */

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
  /** Spawn spot before the fan offset (clusters hits per fighter). */
  ox: number;
  oy: number;
}

/** Hyper meter bar: METER_BARS segments of SEGMENT_W x SEGMENT_H px with SEGMENT_GAP between, under the HUD. */
export const SEGMENT_W = 28;
export const SEGMENT_H = 10;
export const SEGMENT_GAP = 3;
export const METER_W = METER_BARS * SEGMENT_W + (METER_BARS - 1) * SEGMENT_GAP;
/**
 * The meter row sits clear of the HUD block (100 px) and of the health text under the bars (y 24, 16 px), and each meter
 * stops METER_INSET short of its bar's inner end, so the centre column (round timer and pips) has room on both sides.
 */
export const METER_Y = 40;
export const METER_INSET = 0;
/** A full meter pulses its fill once per METER_PULSE_MS (one flash a second: under the WCAG 2.3.1 limit of 3). */
export const METER_PULSE_MS = 1000;
/** Dash pattern (on, off px) of the segment that is still filling, so full and charging differ without colour. */
export const CHARGE_DASH: readonly [number, number] = [4, 3];

export interface MeterShown {
  value: number;
  /** Ms since the meter became full (counts only while full). */
  full: number;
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

export class ArcadeHudModel {
  readonly numbers: readonly DamageNumber[];
  readonly combos: readonly [ComboShown, ComboShown];
  readonly meters: readonly [MeterShown, MeterShown] = [{ value: 0, full: 0 }, { value: 0, full: 0 }];
  /** The foe's ability, Dash cooldowns (view only; foe-tray.ts builds and draws them). */
  foe: readonly { readonly name: string; readonly left: number }[] = [];
  private next = 0;

  /** The slot the next number takes, so it is also the oldest live one: walking slots from here goes oldest first. */
  get nextSlot(): number {
    return this.next;
  }

  constructor() {
    const numbers: DamageNumber[] = [];
    for (let i = 0; i < NUMBER_SLOTS; i++) {
      numbers.push({ live: false, serial: 0, x: 0, y: 0, amount: 0, scaled: false, counter: false, age: 0, held: 0, ox: 0, oy: 0 });
    }
    this.numbers = numbers;
    const combo = (): ComboShown => ({ hits: 0, damage: 0, hold: 0, pop: COMBO_POP_MS, live: false, serial: 0, victim: -1, ax: 0, ay: 0, laneX: 0, anchored: false });
    this.combos = [combo(), combo()];
  }

  /**
   * A damage number at (x, y); the oldest slot is reused once all are in flight. Consecutive numbers fan out
   * (NUMBER_FAN) so hits landing on the same tick do not cover each other.
   */
  spawn(x: number, y: number, amount: number, scaled: boolean, counter: boolean): void {
    let oldest: DamageNumber | undefined;
    let cluster = 0;
    for (const m of this.numbers) {
      if (!m.live || Math.abs(m.ox - x) > NUMBER_MERGE_PX || Math.abs(m.oy - y) > NUMBER_MERGE_PX) continue;
      if (m.age < NUMBER_MERGE_MS && m.scaled === scaled && m.counter === counter) {
        m.amount += amount;
        m.serial++;
        return;
      }
      cluster++;
      if (!oldest || m.age > oldest.age) oldest = m;
    }
    let n: DamageNumber | undefined;
    const fanIdx = this.next;
    if (cluster >= NUMBERS_PER_FIGHTER && oldest) {
      n = oldest;
    } else {
      n = this.numbers[this.next];
      this.next = (this.next + 1) % NUMBER_SLOTS;
    }
    const fan = NUMBER_FAN[fanIdx % NUMBER_FAN.length] ?? [0, 0];
    if (!n) return;
    n.ox = x;
    n.oy = y;
    n.live = true;
    n.serial++;
    n.x = x + fan[0];
    n.y = y + fan[1];
    n.amount = amount;
    n.scaled = scaled;
    n.counter = counter;
    n.age = 0;
    n.held = 0;
  }

  /**
   * The victim's head (x, y) and lane centre x this frame, in Arcade px (Arena, from drawCharacter). `team` is the attacking
   * side (whose combo it is), `id` the victim entity. Ignored unless that combo is live, so it freezes during the fade-out hold.
   */
  anchorCombo(team: 0 | 1, id: number, x: number, y: number, laneX: number): void {
    const c = this.combos[team];
    if (!c.live) return;
    if (c.victim !== id) {
      if (c.victim !== -1) c.serial++;
      c.victim = id;
    }
    c.ax = x;
    c.ay = y;
    c.laneX = laneX;
    c.anchored = true;
  }

  /** True while the TAG! / NAME IN! call shows: new and live numbers wait (up to NUMBER_CALL_HOLD_MS) instead of sitting on it. Set by the view each frame. */
  callUp = false;

  /** Advances by `ms`. `hits`, `damage` and `meter` are the live combo and hyper meter per team (RenderView.arcade()). */
  update(ms: number, hits: readonly number[], damage: readonly number[], meter: readonly number[] = NO_METER, foe: ArcadeHudModel['foe'] = []): void {
    this.foe = foe;
    for (let team = 0; team < this.meters.length; team++) {
      const m = this.meters[team];
      if (!m) continue;
      m.value = meter[team] ?? 0;
      m.full = meterBarsOf(m.value) >= METER_BARS ? m.full + ms : 0;
    }
    for (const n of this.numbers) {
      if (!n.live) continue;
      if (this.callUp && n.held < NUMBER_CALL_HOLD_MS) {
        n.held += ms;
        continue;
      }
      n.age += ms;
      if (n.age >= NUMBER_MS) n.live = false;
    }
    for (let team = 0; team < this.combos.length; team++) {
      const c = this.combos[team];
      if (!c) continue;
      const h = hits[team] ?? 0;
      c.pop += ms;
      if (h >= COMBO_MIN_HITS) {
        const d = damage[team] ?? 0;
        if (!c.live || h < c.hits || d < c.damage) {
          c.serial++;
          c.victim = -1;
          c.anchored = false;
        }
        if (h !== c.hits && COMBO_MILESTONES.includes(h)) c.pop = 0;
        c.hits = h;
        c.damage = d;
        c.hold = COMBO_HOLD_MS;
        c.live = true;
      } else {
        c.live = false;
        if (c.hits > 0) {
          c.hold -= ms;
          if (c.hold <= 0) {
            c.hits = 0;
            c.anchored = false;
            c.victim = -1;
          }
        }
      }
    }
  }
}

const NO_METER: readonly number[] = [0, 0];

/** Full bars in a meter value. */
export function meterBarsOf(value: number): number {
  return Math.min(METER_BARS, Math.floor(value / METER_BAR));
}

/** The meter in words (never colour alone): MAX when full, the bar count once a bar is full, else the percent of the first bar, the same unit as the action bar's "Super 8%". */
export function meterLabel(value: number): string {
  const bars = meterBarsOf(value);
  if (bars >= METER_BARS) return `${String(bars)} MAX`;
  return bars === 0 ? `${String(Math.floor((Math.max(0, value) * 100) / METER_BAR))}%` : String(bars);
}

/** The text beside the meter: `SUPER <label>`, or `SUPER READY` once full (`READY` alone when tight). */
export function meterCaption(value: number, tight: boolean): string {
  if (meterBarsOf(value) >= METER_BARS) return tight ? 'READY' : 'SUPER READY';
  return `${tight ? '' : 'SUPER '}${meterLabel(value)}`;
}

export interface MeterSegment {
  readonly x: number;
  /** Filled width in px (0..SEGMENT_W). */
  readonly fill: number;
  /** Full segments are solid; the one still filling is dashed (CHARGE_DASH). */
  readonly full: boolean;
}

/**
 * Centre y of the SUPER label: level with the segments, but lifted when the boosted phone text (height `textH`) would reach the
 * bench chips, whose top (minus the 2 px frame) is `chipTop`; a 3 px gap is kept, and the label never rises above `floorY`
 * (the life bar's lower edge). Pure.
 */
export function meterLabelY(mid: number, textH: number, chipTop: number, floorY: number): number {
  const lifted = Math.min(mid, chipTop - 2 - 3 - textH / 2);
  return Math.max(lifted, floorY + textH / 2);
}

/** Left edge of a side's meter: team 0 ends METER_INSET before `innerX` (its bar's end toward the centre), team 1 starts as far after it. */
export function meterX(team: number, innerX: number): number {
  return team === 0 ? innerX - METER_INSET - METER_W : innerX + METER_INSET;
}

/** The METER_BARS segments, filling left to right on both sides (one reading direction). */
export function meterSegments(value: number, x: number): MeterSegment[] {
  const out: MeterSegment[] = [];
  for (let i = 0; i < METER_BARS; i++) {
    const part = Math.min(METER_BAR, Math.max(0, value - i * METER_BAR));
    out.push({ x: x + i * (SEGMENT_W + SEGMENT_GAP), fill: Math.floor((part * SEGMENT_W) / METER_BAR), full: part === METER_BAR });
  }
  return out;
}

/** Fill opacity of the meter: steady unless full; a full meter dims for half of each METER_PULSE_MS (steady with reduced motion). */
export function meterFlashAlpha(m: MeterShown, reduced: boolean): number {
  if (reduced || meterBarsOf(m.value) < METER_BARS) return 1;
  return m.full % METER_PULSE_MS < METER_PULSE_MS / 2 ? 1 : 0.35;
}

/** Ready glow strength 0.75..1 for a full Super (bar and action slot): a ~1.2 s breathe; a steady 1 with reduced motion. */
export function readyGlow(timeMs: number, reduced: boolean): number {
  if (reduced) return 1;
  const t = (timeMs % 1200) / 1200;
  return 0.75 + 0.25 * (t < 0.5 ? t * 2 : 2 - t * 2);
}

/** Gold rim round the life bar while SUPER is full: a steady solid edge plus breathing halo layers (grow px, alpha), each scaled by `breathe` (readyGlow). */
export function superRimLayers(breathe: number): { readonly steady: { readonly grow: number; readonly alpha: number }; readonly halo: readonly { readonly grow: number; readonly alpha: number }[] } {
  return { steady: { grow: 2, alpha: 0.95 }, halo: [[7, 0.14], [5, 0.24], [3, 0.38]].map(([grow, alpha]) => ({ grow: grow ?? 0, alpha: (alpha ?? 0) * breathe })) };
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

/**
 * Tick positions (px) for a life bar of `maxHp`: one notch per `step` HP from the zero end `x0` towards the full end `x1`
 * (`x0 > x1` allowed), none at the full end. The step doubles while there would be more than `maxTicks` notches or they would
 * sit closer than `minGapPx`, so the size of the pool reads without clutter (297 HP gets 2 ticks, 591 gets 5).
 */
export function lifeTicks(maxHp: number, x0: number, x1: number, step = 100, maxTicks = 12, minGapPx = 8): number[] {
  if (!(maxHp > 0) || step <= 0) return [];
  const perHp = (x1 - x0) / maxHp;
  let st = step;
  while (Math.ceil(maxHp / st) - 1 > maxTicks || Math.abs(perHp * st) < minGapPx) {
    st *= 2;
    if (st > maxHp) return [];
  }
  const out: number[] = [];
  for (let hp = st; hp < maxHp; hp += st) out.push(x0 + hp * perHp);
  return out;
}

/** The words beside a bar with no active hero (the K.O. gap between rounds or before a tag-in): the last hero's name and K.O., else nothing. */
export function gapLabel(last: { readonly name: string } | undefined, hasActive: boolean): string {
  return !hasActive && last ? `${last.name}  K.O.` : '';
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
export const NUMBER_BOTTOM = 632;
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

/** Registry key: the live white damage pops' rects in WORLD px (an array reused every frame, empty when none is up). Grey numbers move clear of them. */
export const POP_RECTS_KEY = 'tte.popRects';
/** Registry key: the live defence call-outs' (ROOTED, FREED, PARRY ...) rects in WORLD px (an array reused every frame). Grey numbers move clear of them. */
export const CALLOUT_RECTS_KEY = 'tte.calloutRects';

/** True while a damage number is held back for the TAG! call (see ArcadeHudModel.callUp): it is not drawn yet. */
export function numberHeld(n: { age: number; held: number }, callUp: boolean): boolean {
  return callUp && n.age === 0 && n.held < NUMBER_CALL_HOLD_MS;
}

/** Gap (px) a damage number keeps from a pop, a call-out or another number. */
export const NUMBER_POP_GAP = 8;

/**
 * Moves a damage number (centre x, bottom y, half width, height; HUD px) off every obstacle (a live pop, a call-out, or a number
 * already placed this frame) to the nearer free side, a tie going toward the frame centre; if neither side fits in the frame,
 * above the obstacle. At most 3 passes over the first `count` obstacles, then any obstacle still overlapped is cleared by lifting above it. Pure; writes and returns `out`.
 */
export function clearOfPops(cx: number, bottomY: number, halfW: number, h: number, frame: HudRect, obstacles: readonly HudRect[], count: number, out: { x: number; y: number }): { x: number; y: number } {
  const lo = frame.x + NUMBER_MARGIN + halfW;
  const hi = frame.x + frame.w - NUMBER_MARGIN - halfW;
  const centre = frame.x + frame.w / 2;
  let x = cx;
  let y = bottomY;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (let i = 0; i < count; i++) {
      const r = obstacles[i];
      if (!r || !(x + halfW + NUMBER_POP_GAP > r.x && x - halfW - NUMBER_POP_GAP < r.x + r.w && y + NUMBER_POP_GAP > r.y && y - h - NUMBER_POP_GAP < r.y + r.h)) continue;
      const left = r.x - NUMBER_POP_GAP - halfW;
      const right = r.x + r.w + NUMBER_POP_GAP + halfW;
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
      if (r && x + halfW + NUMBER_POP_GAP > r.x && x - halfW - NUMBER_POP_GAP < r.x + r.w && y + NUMBER_POP_GAP > r.y && y - h - NUMBER_POP_GAP < r.y + r.h) {
        y = r.y - NUMBER_POP_GAP;
        lifted = true;
      }
    }
    if (!lifted) break;
  }
  // Stay inside the frame: a tall stack of obstacles may not push the number above the HUD band (overlap beats leaving the frame).
  out.x = x;
  out.y = Math.max(y, NUMBER_TOP + h);
  return out;
}

/** Registry key: the live TAG!/NAME IN! call rect in HUD px (replaced in place; w 0 when no call is up). Numbers avoid it. */
export const TAG_CALL_KEY = 'tte.tagCall';
/** Registry key: the visible combo readouts' rects in HUD px (an array reused every frame). The TAG! call slides clear of them. */
export const COMBO_RECTS_KEY = 'tte.comboRects';
/** Registry key: lists of HUD-px rects other sources want the anchored combo counter to stay clear of, one slot per source (slot 0 = the terrain badge). */
export const HUD_AVOID_KEY = 'tte.hudAvoid';
/** Registry key: the status chips' un-popped rects in HUD px, `[team 0 rects, team 1 rects]` (arrays reused every frame). Pops stay below them. */
export const CHIP_RECTS_KEY = 'tte.chipRects';

/** The HUD camera's real visible frame in HUD px for a view `viewW` logical px wide (zoom = res, centred on 640,360). `HUD_FRAME` is right at 1280 only. */
export function hudFrame(viewW: number, out: { x: number; y: number; w: number; h: number } = { x: 0, y: 0, w: 0, h: 0 }, viewH = 720): { x: number; y: number; w: number; h: number } {
  out.x = 640 - viewW / 2;
  out.y = 0;
  out.w = viewW;
  out.h = viewH;
  return out;
}

/** The camera's world view built from scroll and zoom (the camera's own `worldView` lags a frame). `out` is filled. */
export function viewOfCamera(c: { scrollX: number; scrollY: number; width: number; height: number; zoom: number }, out: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  out.w = c.width / c.zoom;
  out.h = c.height / c.zoom;
  out.x = c.scrollX + c.width / 2 - out.w / 2;
  out.y = c.scrollY + c.height / 2 - out.h / 2;
  return out;
}
