import { mute } from './grim-fx';
import type { HudRect } from '../hud/arcade-hud';
import { clamp01 } from '../views/pose-math';

/** Constants and pure helpers of the Arcade stage hazard view (split from hazard-view.ts, which re-exports them). No Phaser. */
/** The chip never rides higher than this screen y: the HUD's WEATHER meter and badge strip end near 195, and the HUD draws over the arena. */
export const CHIP_MIN_SCREEN_Y = 218;
/** The chip keeps this far above a fighter box (sprite crowns and spikes rise over it) and this far to each side. */
export const CHIP_FOE_LIFT = 64;
export const CHIP_FOE_PAD = 8;

/** A pale, desaturated light of a hazard colour: the luminous core of the tide and gust strike marks (readable on blue and on pale ice). */
export const HAZARD_LIGHTS: readonly number[] = [0xffffff, 0xf0c8a0, 0xbfe4f2, 0xdcc49a, 0xf2f6f8];

/** Muted element colour per hazard kind (index 0 unused): fire, water, earth, air. */
export const HAZARD_COLORS: readonly number[] = [0xffffff, 0xc4481c, 0x2f7394, 0x7d5c38, 0xa3bcc2].map((c, i) => (i === 0 ? c : mute(c, 0.7, 0.95)));

/**
 * Air (gale, kind 4) warning look, air-scoped (arena-floor-air-echo-contrast): the art director found Echo and the telegraph reading
 * poorly on the air floor. The lane fill and the outline stroke are firmer (fill 0.3 -> 0.4, outline 0.3 -> 0.6 alpha, 2 -> 3 px) and
 * the gust streak chevrons are halved (0.32 -> 0.16) so they stop cutting across the fighters.
 */
export const GALE_WARN = { fillAlpha: 0.4, edgeAlpha: 0.6, edgeWidth: 3, chevronAlpha: 0.16 } as const;

/**
 * Warning outline per hazard kind (index 0 unused): dark underlay width and alpha, then the coloured line width and alpha. Water (2) and
 * air (4) sat on a busy pale or blue floor with a thin border (old: water 6 / 0.5 / 3 / 1), so they are firmer now; the gale line keeps
 * GALE_WARN's width and alpha because its rails cut across fighters (qa-r33).
 */
export const WARN_OUTLINE: readonly (readonly [number, number, number, number])[] = [
  [6, 0.5, 3, 1], [6, 0.5, 3, 1], [8, 0.75, 4, 1], [6, 0.5, 3, 1], [8, 0.6, GALE_WARN.edgeWidth, GALE_WARN.edgeAlpha],
];

export interface HazardMarker {
  readonly kind: number;
  /** 'warn' before the strike, 'active' after it. */
  readonly phase: 'warn' | 'active';
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly dir: number;
  /** The outline alpha drawn this frame. */
  readonly alpha: number;
  /** Direction marks drawn this frame (chevrons: every warning, and the tide and gust strikes), 0 otherwise. */
  readonly chevrons: number;
  /** The warning chip text this frame (e.g. `LAVA 2s`), '' once it strikes. */
  readonly label: string;
  /** Test probe: the chip rectangle and the padded foe boxes it was kept clear of this frame (world px); absent without a chip. */
  readonly chip?: { readonly rect: Rect; readonly foes: readonly Rect[] };
}

interface Rect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/** Warning outline alpha: firms from 0.35 to 0.8 as `warnLeft` runs down from `warnTotal`, blinking every 6 ticks unless `reduced`. */
export function hazardWarnAlpha(warnLeft: number, warnTotal: number, tick: number, reduced: boolean): number {
  const ramp = 0.35 + 0.45 * (1 - clamp01(warnLeft / Math.max(1, warnTotal)));
  if (reduced) return ramp;
  return Math.floor(tick / 6) % 2 === 0 ? ramp : ramp * 0.55;
}

/** The scroll offset (px, 0..`gap`) of drifting chevrons: moves `dir` at 2 px a tick; 0 when `reduced`. */
export function chevronShift(tick: number, dir: number, gap: number, reduced: boolean): number {
  if (reduced) return 0;
  return (((tick * 2 * dir) % gap) + gap) % gap;
}

/** Screen-reader line for a hazard warning (no words on screen; this is the audible twin of the telegraph). */
export function hazardAnnouncement(kind: number): string {
  return ['', 'Lava lane warning', 'Riptide warning', 'Rockfall warning', 'Gust warning'][kind] ?? '';
}
/** Where an edge chevron sits when part of a warned box is outside the camera's view. */
export interface EdgeCue {
  /** The view edge the chevron sits on. */
  readonly side: 'left' | 'right' | 'top' | 'bottom';
  /** Along-the-edge position (world px), clamped inside the view and the box's span. */
  readonly pos: number;
}

/**
 * Edge cues for a warned box (pure): one per view edge the box crosses, so a lane that runs off-screen still shows where the
 * rest of it is. `view` is the camera's world view; none when the box is wholly inside or wholly outside (nothing to point at).
 */
export function edgeCues(view: { x: number; y: number; width: number; height: number }, box: { x: number; y: number; w: number; h: number }, inset = 28): EdgeCue[] {
  const vr = view.x + view.width;
  const vb = view.y + view.height;
  const br = box.x + box.w;
  const bb = box.y + box.h;
  if (br <= view.x || box.x >= vr || bb <= view.y || box.y >= vb) return [];
  const midY = Math.min(vb - inset, Math.max(view.y + inset, (Math.max(box.y, view.y) + Math.min(bb, vb)) / 2));
  const midX = Math.min(vr - inset, Math.max(view.x + inset, (Math.max(box.x, view.x) + Math.min(br, vr)) / 2));
  const out: EdgeCue[] = [];
  if (box.x < view.x) out.push({ side: 'left', pos: midY });
  if (br > vr) out.push({ side: 'right', pos: midY });
  if (box.y < view.y) out.push({ side: 'top', pos: midX });
  if (bb > vb) out.push({ side: 'bottom', pos: midX });
  return out;
}
/** Warning progress 0..1 as `warnLeft` runs down from `warnTotal` (the countdown the rockfall ring and the fire fill follow). */
export const warnProgress = (warnLeft: number, warnTotal: number): number => 1 - clamp01(warnLeft / Math.max(1, warnTotal));

/** The slot of HUD_AVOID_KEY the warning chip publishes to (slot 0 is the terrain badge). */
export const HAZARD_AVOID_SLOT = 1;

export type Mut = { -readonly [K in keyof HudRect]: HudRect[K] };
/** A centred world-space box (`cx`, `cy`, `w` by `h`) as a HUD-px rect, for the anchored combo counter to stay clear of the warning chip. Pure; `out` is filled. */
export function chipAvoidRect(cx: number, cy: number, w: number, h: number, from: HudRect, to: HudRect, out: Mut = { x: 0, y: 0, w: 0, h: 0 }): HudRect {
  out.x = to.x + ((cx - w / 2 - from.x) / from.w) * to.w; out.y = to.y + ((cy - h / 2 - from.y) / from.h) * to.h;
  out.w = (w / from.w) * to.w; out.h = (h / from.h) * to.h;
  return out;
}

/** Sets one source's rect list in the shared avoid registry (lower slots filled); undefined clears. */
export function publishAvoidSlot(all: HudRect[][], slot: number, rect: HudRect | undefined): void {
  for (let i = 0; i <= slot; i++) all[i] ??= [];
  const list = all[slot] as HudRect[];
  list.length = rect ? 1 : 0;
  if (rect) list[0] = rect;
}
/**
 * Short on-screen warning word per hazard kind (index 0 unused): fire lava lane, water tide, earth rockfall, air gust. The water
 * one is RIPTIDE: TIDE is already the status chip that slows a hero, and this hazard pushes.
 */
export const HAZARD_WORDS: readonly string[] = ['', 'LAVA', 'RIPTIDE', 'ROCKFALL', 'GUST'];

/** The warning chip text: the hazard word and the whole seconds left (50 ticks a second, rounded up), e.g. `ROCKFALL 2s`; a non-finite `warnLeft` gives the bare word. */
export function hazardLabel(kind: number, warnLeft: number): string {
  const word = HAZARD_WORDS[kind] ?? '';
  if (word === '') return '';
  return Number.isFinite(warnLeft) ? `${word} ${String(Math.max(1, Math.ceil(warnLeft / 50)))}s` : word;
}

/** Impact flash alpha: white for the first 2 ticks of the active phase (steady, not blinking, so safe with reduced motion), else 0. */
export function impactFlash(ticksSinceStrike: number): number {
  return ticksSinceStrike >= 0 && ticksSinceStrike < 2 ? 0.55 : 0;
}

/** Ticks the rockfall dust and debris last after the strike (0.5 s at 50 Hz). */
export const DUST_TICKS = 25;

/** Dust progress at `age` ticks after the strike: `t` 0..1 (grows), `alpha` 1..0 (fades); null once over or before. Reduced motion holds `t` at 1 (a still ring that only fades). Pure. */
export function dustLook(age: number, reduced: boolean): { t: number; alpha: number } | null {
  if (age < 0 || age >= DUST_TICKS) return null;
  const p = age / DUST_TICKS;
  return { t: reduced ? 1 : 1 - (1 - p) * (1 - p), alpha: 1 - p };
}
export const WARN_CORE: readonly number[] = [0xffffff, 0xfff4e6, 0xbfe4f2, 0xffffff, 0xf2f6f8];

/** Alpha of a warn glyph: never below 0.6 so the blink dip (outline alpha 0.19 at worst) cannot make it fade into the floor. */
export function dangerGlyphAlpha(alpha: number): number {
  return 0.6 + 0.4 * Math.min(1, alpha / 0.8);
}

/** Y positions of a column of marks `gap` apart inside [top, top + h), scrolled by `shift` (wraps within one gap; fixed when 0). */
export function columnMarks(top: number, h: number, gap: number, shift: number): number[] {
  const out: number[] = [];
  if (gap <= 0) return out;
  for (let cy = top + (((shift % gap) + gap) % gap); cy < top + h; cy += gap) out.push(cy);
  return out;
}

/** Hot amber-red of the rockfall ground warning (distinct from the lava orange). */
export const EARTH_WARN = 0xff5a1f;

/** Rockfall ground pulse alpha 0.5..1 (a triangle wave, 24 ticks = about 2 Hz at 50 Hz, under the 3 flashes a second limit); steady 0.75 under reduced motion. Pure. */
export function earthPulse(tick: number, reduced: boolean): number {
  if (reduced) return 0.75;
  const ph = (tick % 24) / 24;
  return 0.5 + 0.5 * (ph < 0.5 ? ph * 2 : 2 - ph * 2);
}
