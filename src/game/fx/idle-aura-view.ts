import type Phaser from 'phaser';
import { EntityFlag, arcadePlayfield, type RenderCharacter, type RenderView } from '@core/index';
import { idleLookOf } from '../platform/idle-look';
import { visualBox, type Box } from '../views/hero-scale';
import { arcadeBodyScale } from '../views/display-scale';
import { AURAS } from './ability-aura';
import {
  LINES, PARTS, StrikeBudget, idleLines, idleParts, makeCtx, strikeAge,
  type IdleCtx, type IdleTier,
} from './idle-aura';
import { ensureAtlas } from './idle-aura-atlas';
import { MAX_HALOS, drawHalos, drawLines, drawParts, haloAlpha } from './idle-aura-draw';
import { haloStyle } from './idle-halo';
import { hash01 } from './grim-fx';
import { tri } from '../views/pose-anim';
import { STATUS_LOOKS } from './status-fx';
import { WALL_Y } from './terrain-stage-layout';

export { HALO_SCALE, IDLE_BACK_DEPTH, IDLE_FRONT_DEPTH, PART_LIFT, haloAlpha } from './idle-aura-draw';

/**
 * Phaser side of the idle element auras (see idle-aura.ts and idle-look.ts; idea idle-element-auras). A lazy chunk the Arena
 * mounts in every mode. Per frame, on `postupdate`: for each active hero the pure `idleParts` / `idleLines` fill preallocated
 * buffers; the parts are drawn by pooled Images from one runtime-painted, grain-textured white atlas (tinted per part) and the
 * line shapes by two shared Graphics. A back layer sits under the hero (and under every status view), a front layer over it
 * but under every ability, status and own-element effect. The clock is the fractional view tick (`view.tick + alpha`), so a
 * paused or hit-stopped match holds still and `&manual=1` stepping is repeatable. Presentation only: nothing here reads
 * `Math.random` or touches the sim. Removed with the scene.
 */
const BENCHED_OR_DEAD = EntityFlag.benched | EntityFlag.dead;
const RAMP_TICKS = 16; // tag-in fade, 320 ms
const STRIKE_LOG_MAX = 64;
/** Per-tick movement (px) under which a hero counts as standing (pose-math STAND_SPEED 20 px/s at 50 Hz). */
const STAND_STEP = 0.4;

export interface IdleAuraProbe {
  /** One entry per hero drawn on the last frame. */
  readonly heroes: readonly {
    id: number; sprite: string; element: string; signature: string;
    parts: number; front: number; back: number; segs: number;
    /** 1, or 0.4 while a status or ability aura rides the hero. */
    dim: number; stand: number; age: number;
  }[];
  readonly parts: number;
  readonly front: number;
  readonly back: number;
  readonly segs: number;
  /** Air strikes granted since the scene mounted (the last 64): hero id and view tick of the first strike tick. */
  readonly strikes: readonly { id: number; tick: number }[];
  readonly reduced: boolean;
  readonly highContrast: boolean;
  readonly tier: IdleTier;
  /** The upper bound on parts per hero this tier allows. */
  readonly cap: number;
}

const states = new WeakMap<Phaser.Scene, () => IdleAuraProbe>();
const hiders = new WeakMap<Phaser.Scene, (on: boolean) => void>();

/** Test control: hides every idle aura drawable (for before/after pixel comparison). */
export function idleAuraHide(arena: Phaser.Scene, on: boolean): void {
  hiders.get(arena)?.(on);
}

/** What was drawn on the last frame (test probe), or undefined before the view mounts or after teardown. */
export function idleAuraState(arena: Phaser.Scene): IdleAuraProbe | undefined {
  return states.get(arena)?.();
}

interface Slot {
  born: number;
  stand: number;
  face: number;
  /** Strike state: view tick the current strike granted/refused at, and whether it is on. */
  strikeOn: boolean;
  strikeSeen: number;
  seen: number;
  salt: number;
  sprite: string;
}

const TIER: IdleTier = 'full';

type HeroProbe = IdleAuraProbe['heroes'][number];
type OwnState = (a: Phaser.Scene) => { active: readonly { id: number }[] } | undefined;

/** Everything the per-frame draw mutates; one object per mounted view (module functions take it, no big closure). */
interface AuraState {
  readonly arena: Phaser.Scene;
  readonly view: RenderView;
  readonly alpha: () => number;
  readonly reduceMotion: () => boolean;
  readonly highContrast: () => boolean;
  readonly pos: () => number;
  backG: Phaser.GameObjects.Graphics | undefined;
  frontG: Phaser.GameObjects.Graphics | undefined;
  readonly imgs: Phaser.GameObjects.Image[];
  readonly slots: Map<number, Slot>;
  readonly budget: StrikeBudget;
  readonly strikes: { id: number; tick: number }[];
  readonly ctx: IdleCtx;
  readonly box: Box;
  heroes: HeroProbe[];
  lastRound: number;
  lastTick: number;
  total: { parts: number; front: number; back: number; segs: number };
  reducedNow: boolean;
  readonly halos: Phaser.GameObjects.Image[];
  readonly shades: Phaser.GameObjects.Image[];
  nHalo: number;
  hidden: boolean;
  contrastNow: boolean;
  ownIds: readonly { id: number }[];
  ownState: OwnState | undefined;
  // Per-frame scratch.
  frameTick: number;
  fracTick: number;
  nPart: number;
  nSeg: number;
  statusCount: number;
  readonly haloData: Float32Array; // x, y, w, h, alpha
  readonly haloColor: number[];
  readonly haloAdd: boolean[];
}

function makeState(
  arena: Phaser.Scene, view: RenderView, alpha: () => number, reduceMotion: () => boolean, highContrast: () => boolean, pos: () => number,
): AuraState {
  return {
    arena, view, alpha, reduceMotion, highContrast, pos,
    backG: undefined, frontG: undefined, imgs: [], slots: new Map(), budget: new StrikeBudget(), strikes: [], ctx: makeCtx(),
    box: { x: 0, y: 0, w: 0, h: 0 }, heroes: [], lastRound: -1, lastTick: -1, total: { parts: 0, front: 0, back: 0, segs: 0 },
    reducedNow: false, halos: [], shades: [], nHalo: 0, hidden: false, contrastNow: false, ownIds: [], ownState: undefined,
    frameTick: 0, fracTick: 0, nPart: 0, nSeg: 0, statusCount: 0,
    haloData: new Float32Array(MAX_HALOS * 5), haloColor: [0, 0, 0, 0], haloAdd: [true, true, true, true],
  };
}

/** The slot of a hero (created on first sight), refreshed for this frame: sprite change restarts the age, facing and standing ease. */
function touchSlot(st: AuraState, c: RenderCharacter): Slot {
  const { frameTick } = st;
  let s = st.slots.get(c.id);
  if (!s) {
    s = { born: frameTick, stand: 1, face: 1, strikeOn: false, strikeSeen: -1, seen: frameTick, salt: 0, sprite: c.sprite };
    st.slots.set(c.id, s);
  }
  if (s.sprite !== c.sprite) {
    s.sprite = c.sprite;
    s.born = frameTick;
  }
  s.seen = frameTick;
  let h = 7;
  for (let i = 0; i < c.sprite.length; i++) h = (Math.imul(h, 31) + c.sprite.charCodeAt(i)) | 0;
  s.salt = c.id * 977 + (h & 0xfff);
  if (c.dir === 0) s.face = 1;
  else if (c.dir === 4) s.face = -1;
  const p = st.pos();
  const x = c.px + (c.x - c.px) * p;
  const y = c.py + (c.y - c.py) * p;
  const moved = Math.abs(c.x - c.px) + Math.abs(c.y - c.py);
  s.stand += ((moved < STAND_STEP ? 1 : 0) - s.stand) * 0.12;
  const arcade = st.view.arcade();
  visualBox(x, y, c.w, c.h, arcade ? arcadeBodyScale(c.sprite, c.h) : 1, st.box, arcade ? arcadePlayfield().w : undefined);
  return s;
}

/** Air strikes: asked once per scheduled strike; a refused strike simply does not happen. None in reduced motion. */
function updateStrike(st: AuraState, s: Slot, id: number, element: string): void {
  const { ctx, frameTick } = st;
  ctx.strike = -1;
  if (element !== 'air' || st.reducedNow) return;
  const age = strikeAge(s.salt, frameTick);
  // Decide once per scheduled strike, on the first frame that sees it (a frame can skip its first tick).
  const startTick = frameTick - age;
  if (age >= 0 && s.strikeSeen !== startTick) {
    s.strikeSeen = startTick;
    s.strikeOn = st.budget.allow(id, frameTick);
    if (s.strikeOn) {
      st.strikes.push({ id, tick: frameTick });
      if (st.strikes.length > STRIKE_LOG_MAX) st.strikes.shift();
    }
  }
  if (age < 0) s.strikeOn = false;
  else if (s.strikeOn) ctx.strike = age;
}

function fillCtx(st: AuraState, s: Slot, id: number, statusHit: boolean): void {
  const { ctx } = st;
  const ramp = Math.min(1, (st.fracTick - s.born) / RAMP_TICKS);
  ctx.age = Math.max(0, st.fracTick - s.born);
  ctx.stand = s.stand;
  ctx.reduced = st.reducedNow;
  ctx.tier = TIER;
  ctx.salt = s.salt;
  ctx.face = s.face;
  ctx.noGround = st.ownIds.some((o) => o.id === id);
  ctx.highContrast = st.contrastNow;
  ctx.dim = (statusHit ? 0.4 : 1) * ramp;
  ctx.wallY = WALL_Y;
}

/** Queues this hero's halo for the frame (at most MAX_HALOS). */
function pushHalo(st: AuraState, s: Slot, look: { element: string; amount: number }): void {
  if (st.nHalo >= MAX_HALOS) return;
  const { box, haloData } = st;
  const o = st.nHalo * 5;
  const pulse = st.reducedNow ? 0.85 : 0.8 + 0.2 * tri(st.fracTick / 70 + hash01(0, s.salt));
  haloData[o] = box.x + box.w / 2;
  const hs = haloStyle(look.element);
  haloData[o + 1] = box.y + box.h * hs.cy;
  haloData[o + 2] = box.w * hs.w;
  haloData[o + 3] = box.h * hs.h;
  haloData[o + 4] = haloAlpha(look.element, pulse, look.amount, st.ctx.dim, st.contrastNow);
  st.haloColor[st.nHalo] = hs.color;
  st.haloAdd[st.nHalo] = hs.add;
  st.nHalo++;
}

function visitHero(st: AuraState, c: RenderCharacter, onStatus: (s: { id: number }) => void): void {
  if ((c.flags & BENCHED_OR_DEAD) !== 0) return;
  const look = idleLookOf(c.sprite, c.element);
  if (look.element === 'none' || look.amount <= 0) return;
  const s = touchSlot(st, c);
  st.statusCount = 0;
  st.view.forEachStatus(c.id, onStatus);
  const statusHit = st.statusCount > 0;
  fillCtx(st, s, c.id, statusHit);
  updateStrike(st, s, c.id, look.element);
  pushHalo(st, s, look);
  const p0 = st.nPart;
  st.nPart += idleParts(look, st.box, st.ctx, PARTS, st.nPart);
  const l0 = st.nSeg;
  st.nSeg += idleLines(look, st.box, st.ctx, LINES, st.nSeg);
  let front = 0;
  let back = 0;
  for (let i = p0; i < st.nPart; i++) {
    const p = PARTS[i];
    if (!p) continue;
    // A status or ability aura on the hero takes the front layer.
    if (statusHit && p.front) p.front = false;
    if (p.front) front++;
    else back++;
  }
  st.heroes.push({
    id: c.id, sprite: c.sprite, element: look.element, signature: look.signature, parts: st.nPart - p0, front, back, segs: st.nSeg - l0,
    dim: statusHit ? 0.4 : 1, stand: Math.round(s.stand * 100) / 100, age: Math.round(st.ctx.age * 10) / 10,
  });
}


/** Per-frame bookkeeping before the heroes are visited: clock, rewind and round resets, own-element ids. */
function beginFrame(st: AuraState): void {
  st.reducedNow = st.reduceMotion();
  st.contrastNow = st.highContrast();
  st.frameTick = st.view.tick;
  st.fracTick = st.frameTick + st.alpha();
  if (st.frameTick < st.lastTick) {
    st.budget.clear();
    st.strikes.length = 0;
  }
  st.lastTick = st.frameTick;
  const round = st.view.arcade()?.round ?? 0;
  if (round !== st.lastRound) {
    // A new round starts clean: per-hero state (age, stand) restarts with the heroes.
    if (st.lastRound !== -1) st.slots.clear();
    st.lastRound = round;
  }
  st.ownIds = st.ownState?.(st.arena)?.active ?? st.ownIds;
}

function drawFrame(st: AuraState, visit: (c: RenderCharacter) => void): void {
  beginFrame(st);
  if (!ensureAtlas(st.arena)) return;
  st.nPart = 0;
  st.nSeg = 0;
  st.nHalo = 0;
  st.heroes = [];
  st.view.forEachCharacter(visit);
  for (const [id, s] of st.slots) if (s.seen !== st.frameTick) st.slots.delete(id);
  drawLines(st);
  drawHalos(st);
  drawParts(st);
}

function destroyAll(st: AuraState): void {
  st.backG?.destroy();
  st.frontG?.destroy();
  st.backG = undefined;
  st.frontG = undefined;
  for (const im of st.imgs) im.destroy();
  for (const im of st.halos) im.destroy();
  for (const im of st.shades) im.destroy();
  st.halos.length = 0;
  st.shades.length = 0;
  st.imgs.length = 0;
  st.slots.clear();
}

export function mountIdleAuraView(
  arena: Phaser.Scene,
  view: RenderView,
  alpha: () => number,
  reduceMotion: () => boolean,
  highContrast: () => boolean,
  pos: () => number = alpha,
): void {
  const st = makeState(arena, view, alpha, reduceMotion, highContrast, pos);
  if (view.arcade()) {
    void import('./own-element-view').then((m) => {
      st.ownState = m.ownElementState;
    }, () => undefined); // cosmetic: a failed chunk leaves ownState unset
  }
  // Pre-bound visitors (no closures in the per-frame loop).
  const onStatus = (s: { id: number }): void => {
    if (STATUS_LOOKS[s.id] || AURAS.some((a) => a.status === s.id)) st.statusCount++;
  };
  const visit = (c: RenderCharacter): void => { visitHero(st, c, onStatus); };
  const draw = (): void => { drawFrame(st, visit); };
  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    states.delete(arena);
    hiders.delete(arena);
    destroyAll(st);
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
  hiders.set(arena, (on) => { st.hidden = on; });
  states.set(arena, () => ({
    heroes: st.heroes, ...st.total, strikes: st.strikes.slice(), reduced: st.reducedNow, highContrast: st.contrastNow, tier: TIER, cap: 18,
  }));
}
