import type Phaser from 'phaser';
import { EntityFlag, SimEventKind, type RenderArcade, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { FIGHT_BANNER_TICKS } from '../hud/round-announcer';
import { mountStageBackdrop, type StageBackdrop } from './terrain-stage';
import { mountTileFloor, type TileFloor } from './terrain-floor';
import { mountVoidFloor, type VoidFloor } from './void-floor';
import { mountEarthLight, type EarthLight } from './earth-light';
import { mountStageShade, type StageShade } from './stage-shade';
import { FLOOR_OVERHANG_H } from './arena-camera';
import { coreDisplayWidth, followFontPx } from '../boot/viewport';
import { mountAmbient } from './terrain-ambient';
import { backdropImage, makeText, mirrorBelow, type TerrainParts } from './terrain-view-draw';
import {
  AMBIENT_DEPTH, ARENA_H, ARENA_W, BADGE_PX, BG_DEPTH, CHIP_DEPTH, FLOOR_DEPTH, FX_DEPTH, GLOW_DEPTH, HUD_DEPTH, LABEL_DEPTH, LABEL_PX, TAG_CALL_TICKS, TILES_DEPTH, type TerrainState,
} from './terrain-view-consts';
import { MAX_PATCHES, MAX_SPARKS, STAGE_ELEMENTS, badgeText, nextBackdropAlpha } from './terrain-fx';
import { paintSparks } from './terrain-particle-paint';

export { hasVoidFighter } from '../scenes/arena-logic';

/** Pooled sparks: a ring of MAX_SPARKS slots, the oldest overwritten. */
export interface SparkPool {
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly at: Float64Array;
  next: number;
  /** How many sparks the last paint drew. */
  count: number;
}

export function createSparkPool(): SparkPool {
  return { x: new Float64Array(MAX_SPARKS), y: new Float64Array(MAX_SPARKS), at: new Float64Array(MAX_SPARKS).fill(Number.NEGATIVE_INFINITY), next: 0, count: 0 };
}

/** Records a spark where a rock stopped a shot. */
export function addSpark(pool: SparkPool, x: number, y: number, at: number): void {
  pool.x[pool.next] = x + 20;
  pool.y[pool.next] = y + 20;
  pool.at[pool.next] = at;
  pool.next = (pool.next + 1) % MAX_SPARKS;
}

export function drawSparks(pool: SparkPool, f: Phaser.GameObjects.Graphics, clock: number, reduced: boolean): void {
  pool.count = paintSparks(f, pool.x, pool.y, pool.at, clock, reduced);
}

/** The player's hero (the first living fighter of the local side on the field) while looking for the buff badge. */
export interface HeroFinder {
  stage: number;
  x: number;
  y: number;
  found: boolean;
  visit: (c: RenderCharacter) => void;
}

export function createHeroFinder(side: 0 | 1 = 0): HeroFinder {
  const h: HeroFinder = {
    stage: 0, x: 0, y: 0, found: false,
    visit: (c) => {
      if (h.found || c.team !== side || (c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) return;
      h.found = true;
      h.stage = STAGE_ELEMENTS.indexOf(c.element as (typeof STAGE_ELEMENTS)[number]) + 1;
      h.x = c.x + c.w / 2;
      h.y = c.y + c.h / 2;
    },
  };
  return h;
}

/** The buff badge's text: the player's hero standing in a patch of its own element, else ''. */
export function heroBadge(h: HeroFinder, view: RenderView, stage: number, rects: readonly number[], count: number): string {
  h.found = false;
  view.forEachCharacter(h.visit);
  const found = (): boolean => h.found;
  return found() ? badgeText(stage, h.stage, rects, count, h.x, h.y) : '';
}

/** Two players at one screen: the badge names who has the buff (the word is the arena's, so it is the same for both). */
function pairBadge(one: string, two: string): string {
  if (two === '') return one === '' ? '' : `P1 ${one}`;
  return one === '' ? `P2 ${two}` : `P1 + P2 ${two}`;
}

/** The badge for who is at this screen: the local side's hero, or with two players both of theirs, named. */
export function createBadge(side: 0 | 1, localTwo: boolean): (view: RenderView, stage: number, rects: readonly number[], count: number) => string {
  const one = createHeroFinder(side);
  const two = localTwo ? createHeroFinder(1) : undefined;
  return (view, stage, rects, count) => {
    const own = heroBadge(one, view, stage, rects, count);
    return two ? pairBadge(own, heroBadge(two, view, stage, rects, count)) : own;
  };
}

/** The banner and crowd clocks the event feed sets and the frame reads. */
export interface EventClocks {
  /** The FIGHT! banner's last tick (the floor words stay hidden until then). */
  fightBannerUntil: number;
  /** The tag call's last tick (the floor chips hide under "TAG!" / "<NAME> IN!" so the words never overlap). */
  tagCallUntil: number;
  crowdTick: number;
  crowdSeq: number;
}

/** Reads one tick's events: the banner clocks and the crowd's reactions (once per event). */
export function scanEvents(c: EventClocks, events: readonly SimEvent[], viewTick: number, stageArt: StageBackdrop, nowMs: number): void {
  for (const e of events) if (e.kind === SimEventKind.fight) c.fightBannerUntil = viewTick + FIGHT_BANNER_TICKS;
  for (const e of events) if (e.kind === SimEventKind.tagIn) c.tagCallUntil = viewTick + TAG_CALL_TICKS;
  for (const e of events) {
    if (e.tick < c.crowdTick || (e.tick === c.crowdTick && e.seq <= c.crowdSeq)) continue;
    const kind = e.kind === SimEventKind.hitConfirmed ? 'hit' : e.kind === SimEventKind.superStarted ? 'super' : e.kind === SimEventKind.ko ? 'ko' : undefined;
    if (kind === undefined) continue;
    c.crowdTick = e.tick;
    c.crowdSeq = e.seq;
    stageArt.rouse(kind, nowMs);
  }
}

/** The backdrops' readout (what the test probe reports). */
interface BackdropDrawn {
  backdrop: string;
  nextBackdrop: number;
}

/** The stage's backdrop, the next one fading in over a swap's telegraph. */
export function drawBackdrops(arena: Phaser.Scene, p: TerrainParts, ar: RenderArcade, stage: number, voidFight: boolean, reduced: boolean, drawn: BackdropDrawn): void {
  p.bg = stage > 0 ? backdropImage(arena, voidFight, p.bg, stage, BG_DEPTH) : p.bg;
  drawn.backdrop = p.bg && stage > 0 ? (voidFight ? 'void' : (STAGE_ELEMENTS[stage - 1] ?? '')) : '';
  drawn.nextBackdrop = voidFight ? 0 : nextBackdropAlpha(ar.swapLeft, reduced);
  if (drawn.nextBackdrop > 0) p.next = backdropImage(arena, voidFight, p.next, ar.swapTo, BG_DEPTH + 0.01)?.setAlpha(drawn.nextBackdrop).setVisible(true);
  else p.next?.setVisible(false);
  p.bgBelow = mirrorBelow(arena, p.bg, p.bgBelow);
  p.nextBelow = mirrorBelow(arena, p.next, p.nextBelow);
}

/** The layout last drawn: stage, patch count and the patches' ints. */
export interface LayoutDrawn {
  stage: number;
  count: number;
  rects: number[];
}

/** True (and records the layout) when the stage, patch count or any patch rect differs from the layout drawn. */
export function layoutChanged(drawn: LayoutDrawn, stage: number, count: number, patches: ArrayLike<number>): boolean {
  let changed = stage !== drawn.stage || count !== drawn.count;
  for (let i = 0; i < count * 4 && !changed; i++) changed = patches[i] !== drawn.rects[i];
  if (!changed) return false;
  drawn.stage = stage;
  drawn.count = count;
  for (let i = 0; i < drawn.rects.length; i++) drawn.rects[i] = patches[i] ?? 0;
  return true;
}

// Up to 1.3x on a phone (the weather badge's boost), so the words stay near 8 CSS px.
const wordBoost = (hud: Phaser.Scene): number => Math.min(1.3, Math.max(1, 900 / (coreDisplayWidth(hud) || 900)));

/** Re-sizes the floor words and the badge for the window as it is now; true when a size changed. */
export function sizeTerrainTexts(p: Pick<TerrainParts, 'labels' | 'badge'>, hud: Phaser.Scene): boolean {
  const boost = wordBoost(hud);
  let changed = followFontPx(p.badge, Math.round(BADGE_PX * boost));
  for (const t of p.labels) changed = followFontPx(t, Math.round(LABEL_PX * boost)) || changed;
  return changed;
}

/** The terrain view's Phaser objects, made on the first frame the Hud runs. */
export function makeTerrainParts(arena: Phaser.Scene, hud: Phaser.Scene): TerrainParts {
  const boost = wordBoost(hud);
  return {
    bg: undefined,
    next: undefined,
    bgBelow: undefined,
    nextBelow: undefined,
    glow: arena.add.graphics().setDepth(GLOW_DEPTH),
    floor: arena.add.graphics().setDepth(FLOOR_DEPTH),
    fx: arena.add.graphics().setDepth(FX_DEPTH),
    labels: Array.from({ length: MAX_PATCHES }, () => makeText(arena, Math.round(LABEL_PX * boost), 5).setOrigin(0.5, 1).setPadding(8, 2, 8, 3).setDepth(LABEL_DEPTH)),
    chips: Array.from({ length: MAX_PATCHES }, () => arena.add.graphics().setDepth(CHIP_DEPTH).setVisible(false)),
    plate: hud.add.graphics().setDepth(HUD_DEPTH),
    badge: makeText(hud, Math.round(BADGE_PX * boost), 5).setOrigin(0, 0).setDepth(HUD_DEPTH),
    ambient: mountAmbient(arena, hud, AMBIENT_DEPTH),
  };
}

/** Destroys every Phaser object the parts hold. */
export function destroyParts(parts: TerrainParts): void {
  parts.ambient.destroy();
  for (const o of [parts.bg, parts.next, parts.bgBelow, parts.nextBelow, parts.glow, parts.floor, parts.fx, parts.plate, parts.badge, ...parts.labels, ...parts.chips]) o?.destroy();
}

/** The test probe's chip and fighter-box lists (the chip arrays hold x, y, w, h per chip). */
export function chipProbe(
  chipBox: Float64Array, chipAlpha: Float64Array, chipSlot: Uint8Array, count: number, bodyBox: Float64Array, bodies: number,
): Pick<TerrainState, 'chips' | 'bodies'> {
  return {
    chips: Array.from({ length: Math.max(0, count) }, (_, i) => ({ x: chipBox[i * 4] ?? 0, y: chipBox[i * 4 + 1] ?? 0, w: chipBox[i * 4 + 2] ?? 0, h: chipBox[i * 4 + 3] ?? 0, alpha: chipAlpha[i] ?? 0, slot: chipSlot[i] ?? 0 })),
    bodies: Array.from({ length: bodies }, (_, b) => ({ x: bodyBox[b * 4] ?? 0, y: bodyBox[b * 4 + 1] ?? 0, w: bodyBox[b * 4 + 2] ?? 0, h: bodyBox[b * 4 + 3] ?? 0 })),
  };
}

/** What the layers' per-frame update needs. */
interface LayerFrame {
  scenery: number;
  stage: number;
  voidFight: boolean;
  alpha: number;
  /** View time in ms. */
  ms: number;
  reduced: boolean;
  highContrast: boolean;
  /** The camera's mid x. */
  midX: number;
  patches: readonly number[];
  count: number;
}

/** The floor and stage layers under the patches: tile floor, void floor, crowd/stage art, earth light and the shade over them. */
interface TerrainLayers {
  readonly stageArt: StageBackdrop;
  readonly shade: StageShade;
  update: (f: LayerFrame) => void;
  destroy: () => void;
}

export function mountLayers(arena: Phaser.Scene, base: string, seed: number): TerrainLayers {
  const tiles: TileFloor = mountTileFloor(arena, base, seed, TILES_DEPTH);
  const voidFloor: VoidFloor = mountVoidFloor(arena, ARENA_W, ARENA_H, TILES_DEPTH);
  const stageArt: StageBackdrop = mountStageBackdrop(arena, base);
  const earthLight: EarthLight = mountEarthLight(arena);
  const shade: StageShade = mountStageShade(arena, ARENA_W, ARENA_H + FLOOR_OVERHANG_H, TILES_DEPTH + 0.05);
  return {
    stageArt,
    shade,
    update: (f) => {
      tiles.update(f.scenery, f.alpha, f.patches, f.count);
      voidFloor.update(f.voidFight && f.stage > 0, f.alpha, f.ms, f.reduced);
      earthLight.update(f.scenery, f.alpha, f.ms, f.reduced, f.highContrast);
      stageArt.update(f.scenery, f.midX, f.ms, f.reduced);
    },
    destroy: () => { for (const o of [tiles, voidFloor, stageArt, earthLight, shade]) o.destroy(); },
  };
}
