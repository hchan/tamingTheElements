import type Phaser from 'phaser';
import { EntityFlag, GEM_STRIDE, GEM_T, GEM_TEAM_BASE, GEMS_LENGTH, GemF, GemT, GEM_WORLD_BASE, GemW, type RenderView, type SimEvent } from '@core/index';
import { GEM_POWERUPS } from '../app/gem-powerups';
import { gemElementOfStage, gemTakenView } from '../hud/gem-taken-view';
import { GEM_RADIUS, GEM_SPOTS_KEY } from './gem-boxes';
import { burstLife, gemBurst, shardOutline, type BurstKind } from './gem-burst';
import { giantRingSpots, type GiantRingFighter, type GiantRingSpot } from './gem-giant-ring-view';
import { drawGem, type GemElement } from './gem-shapes';

/**
 * Phaser side of the element gems (G4 mount slice, ideas/done/element-gems-g4.md): draws every untaken gem of the round in
 * the stage element (gem-shapes.ts painters; reduced motion holds a steady glow) and a pickup or fizzle burst at each `gemTaken`
 * event (gem-burst.ts), plus a water burst when a Bubble guard is spent. Reads `SimState.gems` and the event feed only, no new sim events. One Graphics, made on first use;
 * one `postupdate` listener, removed with the scene. Lazy chunk, mounted by arena-lazy-views.
 */
const DEPTH = -0.3;
/** Bursts draw above the fighters (below the HUD) at 3x the painter radius, so shards read at age 0 to 2 over the hazard telegraph. */
export const BURST_DEPTH = 5;
export const BURST_VIEW_SCALE = 3;
const BURST_MIN_ALPHA = 0.85;

interface GemSpot {
  readonly x: number;
  readonly y: number;
}

/** The untaken gems of the sim's gem block: none when the block is absent or the round has not placed them yet. */
export function untakenGems(gems: Int32Array | undefined): GemSpot[] {
  if (gems === undefined || gems.length < GEMS_LENGTH || (gems[GEM_WORLD_BASE + GemW.placed] ?? 0) === 0) return [];
  const out: GemSpot[] = [];
  for (let i = 0; i * GEM_STRIDE < GEM_TEAM_BASE; i++) {
    if ((gems[i * GEM_STRIDE + GemF.taken] ?? 0) !== 0) continue;
    const x = gems[i * GEM_STRIDE + GemF.x] ?? 0;
    const y = gems[i * GEM_STRIDE + GemF.y] ?? 0;
    out.push({ x, y });
  }
  return out;
}

interface GemViewState {
  readonly gems: readonly GemSpot[];
  readonly bursts: number;
  /** Giant buff rings drawn on the last frame. */
  readonly rings: number;
}

interface Burst {
  readonly element: GemElement;
  readonly kind: BurstKind;
  readonly x: number;
  readonly y: number;
  readonly seed: number;
  readonly tick: number;
}

const states = new WeakMap<Phaser.Scene, () => GemViewState>();

/** What the gem view drew on the last frame (test probe), or undefined before the view mounts or after teardown. */
export function gemViewState(arena: Phaser.Scene): GemViewState | undefined {
  return states.get(arena)?.();
}

/**
 * Mounts the gem view; returns the per-tick event feed the Arena fans events into. `gems` reads the live gem block (undefined when
 * the match has none, so a gems-off match draws nothing).
 */
export function mountGemView(arena: Phaser.Scene, view: RenderView, gems: () => Int32Array | undefined, reduceMotion: () => boolean): (events: readonly SimEvent[]) => void {
  let g: Phaser.GameObjects.Graphics | undefined;
  let bg: Phaser.GameObjects.Graphics | undefined;
  let spots: GemSpot[] = [];
  let bursts: Burst[] = [];
  let rings: GiantRingSpot[] = [];
  let seq = 0;
  /** Per team: the deadline of the Bubble guard seen on the last frame, else 0. */
  const bubbles = [0, 0];

  const feed = (events: readonly SimEvent[]): void => {
    for (const e of events) {
      const v = gemTakenView(e);
      if (v) bursts.push({ element: v.element, kind: v.burst, x: v.x, y: v.y, seed: seq++ % 64, tick: view.tick });
    }
  };

  /** A hit spends a Bubble guard with no sim event: the kind goes but its deadline stays (expiry and a new round clear both). */
  const popBubbles = (block: Int32Array, fighters: readonly GiantRingFighter[]): void => {
    for (const team of [0, 1]) {
      const base = GEM_TEAM_BASE + team * GEM_T;
      const kind = (block[base + GemT.active] ?? 0) - 1;
      const until = block[base + GemT.until] ?? 0;
      if (kind < 0 && until !== 0 && until === bubbles[team]) {
        const f = fighters.find((c) => c.team === team && c.element === 'water' && (c.flags & (EntityFlag.benched | EntityFlag.dead)) === 0);
        if (f) bursts.push({ element: 'water', kind: 'pickup', x: f.x + f.w / 2, y: f.y + f.h / 2, seed: seq++ % 64, tick: view.tick });
      }
      bubbles[team] = GEM_POWERUPS.water?.[kind]?.id === 'water-bubble' ? until : 0;
    }
  };

  const draw = (): void => {
    spots = untakenGems(gems());
    bursts = bursts.filter((b) => view.tick - b.tick <= burstLife(b.kind));
    const block = gems();
    const reduced = reduceMotion();
    const stage = view.arcade()?.stage ?? 0;
    rings = [];
    if (block !== undefined) {
      const fighters: GiantRingFighter[] = [];
      view.forEachCharacter((c) => fighters.push({ team: c.team, element: c.element, flags: c.flags, x: c.x, y: c.y, w: c.w, h: c.h }));
      rings = giantRingSpots(block, stage, view.arcade()?.gameTick ?? view.tick, fighters, reduced);
      popBubbles(block, fighters);
    }
    if (spots.length === 0 && bursts.length === 0 && rings.length === 0 && !g) return;
    g ??= arena.add.graphics().setDepth(DEPTH);
    bg ??= arena.add.graphics().setDepth(BURST_DEPTH);
    g.clear();
    bg.clear();
    const element = gemElementOfStage(stage);
    arena.registry.set(GEM_SPOTS_KEY, element ? spots : []);
    if (element) for (const s of spots) drawGem(g, element, s.x, s.y, GEM_RADIUS, view.tick, reduced);
    for (const r of rings) {
      g.lineStyle(3, r.color, r.alpha);
      g.strokeCircle(r.x, r.y, r.radius);
    }
    for (const b of bursts) {
      for (const shard of gemBurst(b.element, b.kind, b.x, b.y, view.tick - b.tick, b.seed, reduced)) {
        const big = { ...shard, r: shard.r * BURST_VIEW_SCALE };
        const a = Math.max(shard.a, BURST_MIN_ALPHA * Math.min(1, shard.a * 2));
        bg.fillStyle(shard.color, a);
        bg.lineStyle(2, 0xf2e6c8, a);
        bg.beginPath();
        shardOutline(big).forEach((p, i) => (i === 0 ? bg?.moveTo(p.x, p.y) : bg?.lineTo(p.x, p.y)));
        bg.closePath();
        bg.fillPath();
        bg.strokePath();
      }
    }
  };

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    states.delete(arena);
    arena.registry.set(GEM_SPOTS_KEY, []);
    g?.destroy();
    bg?.destroy();
    g = undefined;
    bg = undefined;
    spots = [];
    bursts = [];
    rings = [];
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => ({ gems: spots, bursts: bursts.length, rings: rings.length }));
  return feed;
}
