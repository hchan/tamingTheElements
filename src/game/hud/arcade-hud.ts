import { METER_BARS, type AssistTeamView } from '@core/index';
import {
  NUMBER_SLOTS, NUMBER_MS, NUMBER_CALL_HOLD_MS, NUMBER_FAN, NUMBER_MERGE_MS, NUMBER_MERGE_PX, NUMBERS_PER_FIGHTER, COMBO_MIN_HITS, COMBO_HOLD_MS, COMBO_POP_MS, COMBO_MILESTONES, type DamageNumber, type ComboShown,
} from './damage-number-math';
import { meterBarsOf, type MeterShown } from './meter-math';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';

export * from './meter-math';
export * from './damage-number-math';

/**
 * Pure Arcade HUD model (no Phaser): pooled floating damage numbers, the per-team combo counter and the hyper meter
 * (docs/FUN-DESIGN.md section 3). The Arena feeds it and ages it while the sim runs; the Hud scene only draws it.
 */


/**
 * The meter row sits clear of the HUD block (100 px) and of the health text under the bars (y 24, 16 px), and each meter
 * stops METER_INSET short of its bar's inner end, so the centre column (round timer and pips) has room on both sides.
 */
export const METER_Y = 40;
/** Segment height in px (the width and gap live in meter-math.ts). */
export const SEGMENT_H = 10;
/** Dash pattern (on, off px) of the segment that is still filling, so full and charging differ without colour. */
export const CHARGE_DASH: readonly [number, number] = [4, 3];


export class ArcadeHudModel {
  readonly numbers: readonly DamageNumber[];
  readonly combos: readonly [ComboShown, ComboShown];
  readonly meters: readonly [MeterShown, MeterShown] = [{ value: 0, full: 0 }, { value: 0, full: 0 }];
  /** The foe's ability, Dash cooldowns (view only; foe-tray.ts builds and draws them). */
  foe: readonly { readonly name: string; readonly left: number }[] = [];
  /** Per-team assist view (assist-indicator.ts draws it); empty while the dark yAssist flag is off. */
  assist: readonly AssistTeamView[] = [];
  private next = 0;

  /** The slot the next number takes, so it is also the oldest live one: walking slots from here goes oldest first. */
  get nextSlot(): number {
    return this.next;
  }

  constructor() {
    const numbers: DamageNumber[] = [];
    for (let i = 0; i < NUMBER_SLOTS; i++) {
      numbers.push({ live: false, serial: 0, x: 0, y: 0, amount: 0, scaled: false, counter: false, age: 0, held: 0, ox: 0, oy: 0, owner: -1 });
    }
    this.numbers = numbers;
    const combo = (): ComboShown => ({ hits: 0, damage: 0, hold: 0, pop: COMBO_POP_MS, live: false, serial: 0, victim: -1, ax: 0, ay: 0, laneX: 0, anchored: false });
    this.combos = [combo(), combo()];
  }

  /**
   * A damage number at (x, y); the oldest slot is reused once all are in flight. Consecutive numbers fan out
   * (NUMBER_FAN) so hits landing on the same tick do not cover each other. `owner` is the fighter who was hit: only
   * that fighter's numbers add up or count towards the cap, however close the other one stands.
   */
  spawn(x: number, y: number, amount: number, scaled: boolean, counter: boolean, owner = -1): void {
    let oldest: DamageNumber | undefined;
    let cluster = 0;
    for (const m of this.numbers) {
      if (!m.live || m.owner !== owner || Math.abs(m.ox - x) > NUMBER_MERGE_PX || Math.abs(m.oy - y) > NUMBER_MERGE_PX) continue;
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
    n.owner = owner;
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




/** Registry key: the live white damage pops' rects in WORLD px (an array reused every frame, empty when none is up). Grey numbers move clear of them. */
export const POP_RECTS_KEY = 'tte.popRects';
/** Registry key: the live defence call-outs' (ROOTED, FREED, PARRY ...) rects in WORLD px (an array reused every frame). Grey numbers move clear of them. */
export const CALLOUT_RECTS_KEY = 'tte.calloutRects';



/** Registry key: the live TAG!/NAME IN! call rect in HUD px (replaced in place; w 0 when no call is up). Numbers avoid it. */
export const TAG_CALL_KEY = 'tte.tagCall';
/** Registry key: the visible combo readouts' rects in HUD px (an array reused every frame). The TAG! call slides clear of them. */
export const COMBO_RECTS_KEY = 'tte.comboRects';
/** Registry key: lists of HUD-px rects other sources want the anchored combo counter to stay clear of, one slot per source (slot 0 = the terrain badge). */
export const HUD_AVOID_KEY = 'tte.hudAvoid';
/** The time-of-day chip's slot of HUD_AVOID_KEY (0 is the terrain badge, 1 the hazard chip, 2 the tutorial card). Call-outs stay off it too. */
export const HUD_AVOID_LUMINANCE = 3;
/** Registry key: the status chips' un-popped rects in HUD px, `[team 0 rects, team 1 rects]` (arrays reused every frame). Pops stay below them. */
export const CHIP_RECTS_KEY = 'tte.chipRects';

/** The HUD camera's real visible frame in HUD px for a view `viewW` logical px wide (zoom = res, centred on 640,360). `HUD_FRAME` is right at 1280 only. */
export function hudFrame(viewW: number, out: { x: number; y: number; w: number; h: number } = { x: 0, y: 0, w: 0, h: 0 }, viewH = LOGICAL_HEIGHT): { x: number; y: number; w: number; h: number } {
  out.x = LOGICAL_WIDTH / 2 - viewW / 2;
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
