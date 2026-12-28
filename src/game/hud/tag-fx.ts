import { SwapBlock, type Element } from '@core/index';
import { CHARACTERS, CHARACTER_TEXT, TAG_COOLDOWN_TICKS } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { LOGICAL_WIDTH } from '../boot/viewport';
import { clamp01 } from '../views/pose-math';
import { elementGlyph } from './bars';
import { ORB_CLEAR_GAP } from './orb-clear';
import { PILL_BAR_H, PILL_W, PILL_X0, tagPill } from './slim-hud';
import { stunSecs } from './stun-secs';

/**
 * Pure rules of the Arcade tag-team view (FUN-DESIGN 2.6 and section 3, WP-arcade-tag-view): the words, timing and shapes
 * the Phaser side (`tag-view.ts`) draws. No Phaser, no DOM, no sim state. Every cue has a word or a pattern, never colour
 * alone; reduced motion keeps every word, ring and bar and drops the slide, the ring's growth and the scale-in.
 */

const SWAP_HELD = SwapBlock.wait | SwapBlock.stun | SwapBlock.assisting;
/** Whether a `swapBlock` refuses a tag for long enough to show it: round not in play, hit stun or an assist running (a cast's few frozen or busy ticks do not). */
export const tagHeld = (bits: number): boolean => (bits & SWAP_HELD) !== 0;

/** Effect lengths in view ticks (50 Hz), so they hold while the sim is paused. */
export const FLASH_TICKS = 24;
export const CALL_TICKS = 60;
const CALL_IN_TICKS = 8;
const CALL_OUT_TICKS = 12;
const CALL_IN_SCALE = 1.6;
/** Red life ("recoverable" HP between the health and the rest cap): dashes over the grey rest stroke, as FUN-DESIGN 3. */
export const RED_DASH: readonly [number, number] = [6, 4];
export const RED_COLOR = 0xe0303a;
/** High contrast: Okabe-Ito reddish purple, apart from the blue, yellow and orange health fills. */
export const RED_COLOR_HC = 0xcc79a7;

/**
 * One HUD health bar as `bars.ts` lays it out (`mainBar`, `benchBar`, `sideOffset`; pinned by a test). Kept here because
 * importing `bars.ts` would grow the phaser-config chunk's export list over its size budget.
 */
export interface Bar {
  readonly minX: number;
  readonly maxX: number;
  readonly y: number;
  readonly line: number;
  /** Team 1's main bar fills from its right edge (as `BarGeometry.mirror`). */
  readonly mirror?: boolean;
}

/** The HUD's horizontal centre (640 px). */
export const CENTRE_X = LOGICAL_WIDTH / 2;
/** A side's block: team 0 on the left half of the 1280 px HUD, team 1 on the right. */
export const teamX = (team: number): number => team * CENTRE_X;
/** The slim HUD's bars (`slim-hud.ts` `slimBar` and `chipBar`; a test pins the numbers). */
export const mainBarOf = (team: number): Bar => ({ minX: team === 0 ? 120 : 700, maxX: team === 0 ? 580 : 1160, y: 20, line: 16, ...(team === 0 ? {} : { mirror: true }) });
const BENCH_BAR_W = 60;
const BENCH_STEP = 64;
const BENCH_GAP = 4;
/** Left edge of team 0's bench bar `i` (left of the pill, `BENCH_STEP` apart); team 1 mirrors it. */
export const benchLeftX = (i: number): number => PILL_X0 - BENCH_GAP - BENCH_BAR_W - i * BENCH_STEP;
export const benchBarOf = (team: number, i: number): Bar => {
  const x = team === 0 ? benchLeftX(i) : LOGICAL_WIDTH - benchLeftX(i) - BENCH_BAR_W;
  return { minX: x, maxX: x + BENCH_BAR_W, y: 123, line: 6 };
};

/** The tag-cooldown bar's size. */
export const TAG_BAR_W = 72;
export const TAG_BAR_H = 8;

/**
 * Where a side's tag lines go, as [x, y] from its first bench bar's start (x) and the HUD top (y), in line order (IN, the
 * BENCH lines, the tag word), and the tag bar's top left; `rowH` is a text row's height. Two heroes: three rows under the
 * bench bar. Three (3v3, WP-arcade-3v3): each BENCH line under its own bench bar, then a row with the tag bar, its word
 * and the IN line (the gold frame on the main bar shows who is in as well).
 */
export function tagLayout(heroes: number, rowH: number, boost: number): { readonly rows: [number, number][]; readonly bar: [number, number] } {
  const under = (i: number): number => 26 + i * 40 + 6;
  const word = TAG_BAR_W + 8;
  const barY = (y: number): number => y + (rowH - 5 - TAG_BAR_H) / 2;
  if (heroes < 3) return { rows: [[0, under(0)], [0, under(0) + rowH], [word, under(0) + 2 * rowH]], bar: [0, barY(under(0) + 2 * rowH)] };
  const y = under(1) + rowH;
  return { rows: [[word + Math.round(110 * boost), y], [0, under(0)], [0, under(1)], [word, y]], bar: [0, barY(y)] };
}

/** Splits [from, to] into [on, off] dashes, as `dashSegments`. */
export function dashes(from: number, to: number, [on, off]: readonly [number, number]): [number, number][] {
  const out: [number, number][] = [];
  for (let x = from; x < to; x += on + off) out.push([x, Math.min(to, x + on)]);
  return out;
}

/** The red-life span [health end, rest-cap end] on bar `b`, as `barFill` places its two strokes (lower x first; on a mirrored bar the span lies left of the anchor, so it is [rest-cap end, health end]). */
export function redSpan(b: Bar, h: TagHero): [number, number] {
  const at = (v: number): number => Math.ceil((b.maxX - b.minX) * (h.maxHp > 0 ? clamp01(v / h.maxHp) : 0) + b.minX);
  if (b.mirror) return [b.maxX - (at(h.restCap) - b.minX), b.maxX - (at(h.hp) - b.minX)];
  return [at(h.hp), at(h.restCap)];
}

/** "Pax": the character's name from its sprite key (the render view carries sprites, not ids). */
export function heroName(sprite: string): string {
  const id = CHARACTERS.find((c) => c.sprite === sprite)?.id;
  return (id && CHARACTER_TEXT.get(id)?.name) ?? sprite;
}

const pct = (n: number, max: number): number => Math.ceil((Math.max(0, n) * 100) / Math.max(1, max));

/** One hero of a team as the tag view reads it off the render view. */
export interface TagHero {
  readonly sprite: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly restCap: number;
  readonly dead: boolean;
  /** Shown as a glyph after the name (short, so the line still fits beside the round pips) so a benched hero's element is never colour alone. */
  readonly element?: Element;
}

/** Red life in per cent of max HP (0 when none). */
export const redPct = (h: TagHero): number => (h.dead || h.restCap <= h.hp ? 0 : pct(h.restCap - h.hp, h.maxHp));

/** The benched hero's line: "BENCH Pax 40% +20% red", or "BENCH Pax K.O.". */
export function benchLabel(h: TagHero): string {
  const name = h.element === undefined ? heroName(h.sprite) : `${heroName(h.sprite)} ${elementGlyph(h.element)}`;
  if (h.dead || h.hp <= 0) return `BENCH ${name} K.O.`;
  const red = redPct(h);
  return `BENCH ${name} ${String(pct(h.hp, h.maxHp))}%${red > 0 ? ` +${String(red)}% red` : ''}`;
}

/** The active hero's line: "IN Sindarosa". */
export const activeLabel = (sprite: string): string => `IN ${heroName(sprite)}`;

/**
 * Tag readiness from the game ticks left on the tag cooldown: the label ("TAG READY", "TAG 2.5s", "NO TAG" when every
 * bench hero is down) and the elapsed fraction (0..1) the cooldown bar fills to.
 */
export function tagReadout(left: number, partnerDown: boolean): { readonly label: string; readonly fill: number } {
  if (partnerDown) return { label: 'NO TAG', fill: 0 };
  if (left <= 0) return { label: 'TAG READY', fill: 1 };
  return { label: `TAG ${stunSecs(left)}`, fill: Math.max(0, 1 - left / TAG_COOLDOWN_TICKS) };
}

/**
 * The tag pill's frame (word and cooldown bar together) in Hud px, so a ready bar reads as a labelled slot rather than a bare
 * orange stub beside the bench portrait (qa-r55, tag-second-slot-empty-stub).
 */
export function pillFrame(team: number): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  const p = tagPill(team);
  const y = p.wordY - 3;
  return { x: p.x - 2, y, w: PILL_W + 4, h: p.barY + PILL_BAR_H + 2 - y };
}

/** The announcer-style call: "TAG!" for a tag, "PAX IN!" for a KO entrance. */
export const callText = (to: string, ko: boolean): string => (ko ? `${heroName(to).toUpperCase()} IN!` : 'TAG!');

/** The live-region line for a tag (`team` 0 is the player) or a KO entrance. */
export function tagLine(team: number, from: string, to: string, ko: boolean, localTwo = false): Announcement {
  const a = heroName(from);
  const b = heroName(to);
  const mine = team === 0;
  const one = ko
    ? `${mine ? '' : 'Enemy '}${a} is down. ${b} steps in.`
    : mine ? `Tag! ${b} is in, ${a} rests.` : `The enemy tagged in ${b}.`;
  // Two players at one screen: neither is "the enemy", so the line names the player.
  const two = `Player ${String(team + 1)}: ${ko ? `${a} is down. ${b} steps in.` : `tag! ${b} is in, ${a} rests.`}`;
  const text = localTwo ? two : one;
  return { key: `${ko ? 'koIn' : 'tag'}${String(team)}`, text, important: false, keep: true };
}

/** The KO entrance call ("NAME IN!") is smaller and capped in width, so it pops in without swallowing the screen (WP-HF2). */
export const CALL_KO_PX = 34;
export const CALL_KO_MAX_W = 360;
const CALL_KO_IN_SCALE = 1.25;

/** The scale that keeps a KO call (`width` px at scale 1) within CALL_KO_MAX_W at `scale`; TAG! (not ko) is never capped. */
export const callFit = (width: number, scale: number, ko: boolean): number => (ko && width * scale > CALL_KO_MAX_W ? CALL_KO_MAX_W / Math.max(1, width) : scale);

/** The call's scale (scales in from 1.6x, a KO entrance from 1.25x, unless reduced) and alpha (fades out at the end) at view-tick age `t`. */
export function callPose(t: number, reduced: boolean, ko = false): { readonly scale: number; readonly alpha: number } {
  const k = clamp01(t / CALL_IN_TICKS);
  const from = ko ? CALL_KO_IN_SCALE : CALL_IN_SCALE;
  return {
    scale: reduced ? 1 : from - (from - 1) * k * (2 - k),
    alpha: clamp01((CALL_TICKS - t) / CALL_OUT_TICKS),
  };
}

/**
 * The entrance flash at age `t` (view ticks, 0..FLASH_TICKS) around a fighter `h` px tall: a white core flash in the first
 * ticks, a ring that grows from 0.5h to 1.3h (static at 1h with reduced motion) and fades, and the slide: speed lines that
 * close in from the team's side (`slide` px from the centre, 0 once arrived; none with reduced motion).
 */
export function flashPose(t: number, h: number, reduced: boolean): { readonly core: number; readonly ring: number; readonly alpha: number; readonly slide: number } {
  const p = clamp01(t / FLASH_TICKS);
  const ease = 1 - (1 - p) * (1 - p);
  return {
    core: Math.max(0, 1 - t / 6) * 0.7,
    ring: reduced ? h : h * (0.5 + 0.8 * ease),
    alpha: 1 - p,
    slide: reduced ? 0 : h * 2 * (1 - Math.min(1, t / 10)),
  };
}

/** A rectangle in Hud px. */
interface FlashRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The swap flash on the life bar: the bar's own frame (the gold active frame is `mainBarOf` plus 2 px) grown by 2 px more on
 * every side, so it hugs the bar, never reaches the portrait or the name row, and never changes size (WP-HF1: it used to
 * grow to 10 px out, and a held tick left that black-edged box on screen). Written into `out` so nothing is allocated.
 */
export function barFlashRect(team: number, out: FlashRect = { x: 0, y: 0, w: 0, h: 0 }): FlashRect {
  const b = mainBarOf(team);
  out.x = b.minX - 2;
  out.y = b.y - 11;
  out.w = b.maxX - b.minX + 4;
  out.h = 22;
  return out;
}

/**
 * The swap flash at view-tick age `t` (WP-HF2): a bone rim (white in high contrast) hugging the bar frame, plus one bright glint
 * stripe that sweeps across the bar. No wash over the bar (it made a light fill look dimmed): the fill is never lighter than
 * idle except under the stripe. `glintX` is the stripe's left edge as an offset from the rect's x, already clipped to the rect;
 * `glintW` is 0 when there is none. Reduced motion: no sweep, the rim and a 4-tick faint wash.
 */
interface BarFlash {
  on: boolean;
  rim: number;
  wash: number;
  color: number;
  width: number;
  glintX: number;
  glintW: number;
}
const FLASH_BONE = 0xf1e8cf;
/** `barFlashRect(...).w` (both teams; a test pins it), a constant so the pose allocates nothing. */
const FLASH_RECT_W = 464;
export const GLINT_W = 28;
export const GLINT_TICKS = 12;
export const GLINT_ALPHA = 0.55;
export function barFlashPose(t: number, reduced: boolean, hc: boolean, out: BarFlash = { on: false, rim: 0, wash: 0, color: 0, width: 2, glintX: 0, glintW: 0 }): BarFlash {
  const k = 1 - t / FLASH_TICKS;
  out.on = t >= 0 && t < FLASH_TICKS;
  out.rim = out.on ? k : 0;
  out.wash = out.on && reduced && t < 4 ? 0.15 * (1 - t / 4) : 0;
  out.color = hc ? 0xffffff : FLASH_BONE;
  out.width = t < 6 ? 3 : 2;
  out.glintX = 0;
  out.glintW = 0;
  if (out.on && !reduced && t < GLINT_TICKS) {
    const w = FLASH_RECT_W;
    const left = -GLINT_W + (w + GLINT_W) * (t / GLINT_TICKS);
    out.glintX = Math.max(0, left);
    out.glintW = Math.max(0, Math.min(w, left + GLINT_W) - out.glintX);
  }
  return out;
}

/** Gap (HUD px) between the bottom of the TAG! call and the top of the drawn head it announces. */
export const CALL_HEAD_GAP = 70;
/** Highest the call's centre may sit: under the name row and the status chips. */
export const CALL_TOP_MIN = 144;

/**
 * Where the call text (centre) goes: over the drawn head (`headX`, `headY` = top of the head in HUD px), never under the top
 * bar and chips, stopping under the magic orb row of its half (`rows`, one per team, when drawn), kept clear of the `avoid` rects (the combo readouts) by sliding towards the screen centre (`centreX`, the HUD frame's centre; wider than 1280 on a wide view).
 */
export function placeCall(headX: number, headY: number, halfW: number, h: number, avoid: readonly { x: number; y: number; w: number; h: number }[], out: { x: number; y: number }, centreX = CENTRE_X, rows?: readonly { y: number; h: number }[]): { x: number; y: number } {
  const row = rows?.[headX < centreX ? 0 : 1];
  const y = Math.max(CALL_TOP_MIN, headY - CALL_HEAD_GAP, row ? row.y + row.h + ORB_CLEAR_GAP + h / 2 : 0);
  let x = headX;
  for (const r of avoid) {
    if (!(x + halfW > r.x && x - halfW < r.x + r.w && y + h / 2 > r.y && y - h / 2 < r.y + r.h)) continue;
    x = x < centreX ? r.x + r.w + halfW : r.x - halfW;
  }
  out.x = x;
  out.y = y;
  return out;
}
