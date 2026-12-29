import type Phaser from 'phaser';
import type { RenderView, SimEvent } from '@core/index';
import type { Box } from '../views/hero-scale';
import { CC_TIER_CAPS, CcTracker, makeCcOut, makeRead, type CcKindOrNone, type CcRead, type CcRelease } from './cc-fx';
import { shareCcTracker } from './cc-share';
import { FlashGate } from './flash-gate';
import { ensureAtlas } from './cc-view-atlas';
import { SLOTS, onMelee, onTeam, resetCcPaint, visitHero, type CcPaint, type CcRow } from './cc-view-painters';
export { ATLAS_KEY, CELL, ensureAtlas } from './cc-view-atlas';
export { CC_DEPTH } from './cc-view-painters';
import type { IdleTier } from './idle-aura';

/**
 * Phaser side of the crowd-control overlay (idea crowd-control-animations, CA4; look model in cc-fx.ts). A lazy chunk the Arena
 * mounts in every mode. Per frame, on `postupdate`, for each active hero: the read-outs (stun, root, mire, knockback, statuses)
 * go to the pure `CcTracker`, whose state drives `ccParts` / `ccReleaseParts`. Parts are pooled Images from one runtime-painted,
 * grain-textured white atlas (tinted per part); line shapes (gyre bands, strands, scuffs, cracks) and the break-out ring go to
 * two shared Graphics (a normal one and an additive one). All clocks are view ticks (`view.tick + alpha`), so a paused match
 * holds still. The break-out ring is the only flash-like cue: a `FlashGate` allows one per hero per 17 ticks. Nothing here
 * touches the sim, and the frame path allocates nothing after the first frames. Removed with the scene.
 * The per-status painters live in cc-view-painters.ts.
 */

interface CcFxProbe {
  /** One entry per hero with a look on the last frame. */
  readonly heroes: readonly { id: number; kind: CcKindOrNone; release: CcRelease; parts: number; segs: number; age: number; back: number; front: number }[];
  readonly parts: number;
  readonly segs: number;
  /** Break-out rings, locked cracks and wall puffs drawn on the last frame. */
  readonly rings: number;
  readonly cracks: number;
  readonly puffs: number;
  /** Cumulative since the scene mounted: rings and cracks started, rings the FlashGate refused. */
  readonly started: { readonly ring: number; readonly crack: number; readonly puff: number; readonly denied: number };
  readonly reduced: boolean;
  readonly highContrast: boolean;
  readonly tier: IdleTier;
}

const states = new WeakMap<Phaser.Scene, () => CcFxProbe>();

/** What was drawn on the last frame (test probe), or undefined before the view mounts or after teardown. */
export function ccFxState(arena: Phaser.Scene): CcFxProbe | undefined {
  return states.get(arena)?.();
}

function makePaint(arena: Phaser.Scene, view: RenderView, tracker: CcTracker): CcPaint {
  const read: CcRead = makeRead();
  const box: Box = { x: 0, y: 0, w: 0, h: 0 };
  return {
    arena, view, tracker, read, box,
    gate: new FlashGate(),
    out: makeCcOut(CC_TIER_CAPS.full.parts, CC_TIER_CAPS.full.segs),
    imgs: [],
    rows: [] as CcRow[],
    ringSeq: new Int32Array(SLOTS),
    ringBorn: new Float64Array(SLOTS).fill(-1e9),
    crackSeq: new Int32Array(SLOTS),
    wallPrev: new Uint8Array(SLOTS),
    puffBorn: new Float64Array(SLOTS).fill(-1e9),
    puffX: new Float32Array(SLOTS),
    puffY: new Float32Array(SLOTS),
    puffDir: new Int8Array(SLOTS),
    puffRise: new Int8Array(SLOTS),
    teamX: new Float64Array(2),
    teamSeen: new Uint8Array(2),
    meleeLive: new Uint8Array(2),
    tier: 'full',
    gfx: undefined,
    glow: undefined,
    tick: 0, fracTick: 0, reducedNow: false, contrastNow: false,
    nRows: 0, usedParts: 0, usedSegs: 0, nRing: 0, nCrack: 0, nPuff: 0,
    sRing: 0, sCrack: 0, sPuff: 0, sDenied: 0,
    frozenSeen: 0, slowSeen: 0, lockedLeft: 0, slowLeft: 0,
  };
}

/**
 * Mounts the overlay. Returns the event feed: the Arena calls it with each step's events (latches and release reasons).
 * `alpha` is the render interpolation fraction (timing); `pos` is the position fraction (HoldLerp, still during holds), default `alpha`.
 */
export function mountCcView(
  arena: Phaser.Scene,
  view: RenderView,
  alpha: () => number,
  reduceMotion: () => boolean,
  highContrast: () => boolean,
  pos: () => number = alpha,
): (events: readonly SimEvent[]) => void {
  const tracker = new CcTracker(SLOTS);
  shareCcTracker(arena, tracker);
  const s = makePaint(arena, view, tracker);
  let lastTick = -1;
  let lastRound = -1;

  const draw = (): void => {
    s.reducedNow = reduceMotion();
    s.contrastNow = highContrast();
    s.tick = view.tick;
    s.fracTick = s.tick + alpha();
    if (s.tick < lastTick) {
      s.gate.clear();
      resetCcPaint(s);
    }
    lastTick = s.tick;
    const round = view.arcade()?.round ?? 0;
    if (round !== lastRound) {
      if (lastRound !== -1) resetCcPaint(s);
      lastRound = round;
    }
    if (!ensureAtlas(arena)) return;
    s.gfx?.clear();
    s.glow?.clear();
    s.nRows = s.usedParts = s.usedSegs = s.nRing = s.nCrack = s.nPuff = 0;
    s.teamSeen[0] = s.teamSeen[1] = 0;
    s.meleeLive[0] = s.meleeLive[1] = 0;
    view.forEachCharacter((c) => { onTeam(s, c); });
    view.forEachProjectile((p) => { onMelee(s, p); }, true);
    view.forEachCharacter((c) => { visitHero(s, c, alpha, pos); });
    for (let i = s.usedParts; i < s.imgs.length; i++) s.imgs[i]?.setVisible(false);
  };

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    states.delete(arena);
    s.gfx?.destroy();
    s.glow?.destroy();
    s.gfx = undefined;
    s.glow = undefined;
    for (const im of s.imgs) im.destroy();
    s.imgs.length = 0;
    s.gate.clear();
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => ({
    heroes: s.rows.slice(0, s.nRows).map((r) => ({ ...r })),
    parts: s.usedParts,
    segs: s.usedSegs,
    rings: s.nRing,
    cracks: s.nCrack,
    puffs: s.nPuff,
    started: { ring: s.sRing, crack: s.sCrack, puff: s.sPuff, denied: s.sDenied },
    reduced: s.reducedNow,
    highContrast: s.contrastNow,
    tier: s.tier,
  }));
  return (events) => {
    for (const ev of events) tracker.feed(ev, view.tick);
  };
}
