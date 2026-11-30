import type Phaser from 'phaser';
import { EntityFlag, SimEventKind, type RenderArcade, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { FIGHT_BANNER_TICKS } from '../hud/round-announcer';
import type { StageBackdrop } from './terrain-stage';
import { backdropImage, type TerrainParts } from './terrain-view-draw';
import { BG_DEPTH, TAG_CALL_TICKS } from './terrain-view-consts';
import { MAX_SPARKS, STAGE_ELEMENTS, badgeText, nextBackdropAlpha } from './terrain-fx';
import { paintSparks } from './terrain-particle-paint';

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

/** The player's hero (the first living team-0 fighter on the field) while looking for the buff badge. */
export interface HeroFinder {
  stage: number;
  x: number;
  y: number;
  found: boolean;
  visit: (c: RenderCharacter) => void;
}

export function createHeroFinder(): HeroFinder {
  const h: HeroFinder = {
    stage: 0, x: 0, y: 0, found: false,
    visit: (c) => {
      if (h.found || c.team !== 0 || (c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) return;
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
export interface BackdropDrawn {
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

/** True when the Void character is on the field (the Tour's last boss). */
export function hasVoidFighter(view: RenderView): boolean {
  let found = false;
  view.forEachCharacter((c) => { if (c.element === 'void') found = true; });
  return found;
}
