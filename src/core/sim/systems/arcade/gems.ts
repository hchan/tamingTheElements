import { ARCADE_P1_START_X, ARCADE_P2_START_X, ARCADE_START_Y } from '../../../data/arcade';
import { CHARACTER_HEIGHT, CHARACTER_WIDTH } from '../../../data/chapters';
import {
  GEM_BOX_PX, GEM_BUFF_TICKS, GemFire, GEM_EDGE_PX, GEM_FALLBACK_SLOTS, GEM_KINDS, GEM_REDRAWS, GEM_SPACING_PX, GEM_SPAWN_CLEAR_PX, GEMS_PER_ROUND,
} from '../../../data/gems';
import { seedSfc32 } from '../../../rng/seed';
import { inFight, isArcade, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import {
  ARCADE_WORLD_BASE, ArcadeW, GEM_STRIDE, GEM_T, GEM_TEAM_BASE, GEM_WORLD_BASE, GemF, GemT, GemW, PATCH_MAX, TEAM_COUNT, World as W,
  type SimState,
} from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { stepGemEarthAir } from './gem-earth-air';
import { endGemBuff, growGiant } from './gem-effects';
import { kindOf, stageOf } from './terrain';

/**
 * Element gems (slice G1, docs/design/element-gems.md). Arcade only and only when the gem block exists (`GEMS_ON`).
 * The first fight tick of a round places GEMS_PER_ROUND gems: two mirrored about the centre line (the left one drawn) and
 * one on it, from the stream `gems.place.<round>` of the match seed. A controlled fighter whose element is the stage
 * element picks a gem up on overlap (`gemTaken`): the kind is drawn from the team's unused kinds with the stream
 * `gems.pick.<n>`; after all three are used a gem fizzles (power -1). Effects read the kind through `gemPower` (gem-power.ts).
 */
const FIRE = 1;
const AW = (f: number): number => ARCADE_WORLD_BASE + f;
const TB = (team: number, f: number): number => GEM_TEAM_BASE + team * GEM_T + f;

/** Round reset: no placed gems and no active power-up; the used-kinds masks and the pick counter stay. */
export function clearGems(s: SimState): void {
  if (s.gems.length === 0) return;
  s.gems.fill(0, 0, GEM_TEAM_BASE);
  for (let team = 0; team < TEAM_COUNT; team++) endGemBuff(s, team);
  s.gems[GEM_WORLD_BASE + GemW.placed] = 0;
}

/** Active power-up of a team: its kind (0..2) or -1 for none. */
export function gemActiveKind(s: SimState, team: number): number {
  return (s.gems[TB(team, GemT.active)] ?? 0) - 1;
}

function clearOf(world: SimWorld, x: number, y: number, placed: readonly (readonly [number, number])[]): boolean {
  const s = world.state;
  const cy = ARCADE_START_Y + CHARACTER_HEIGHT / 2;
  for (const sx of [ARCADE_P1_START_X, ARCADE_P2_START_X]) {
    const dx = x - (sx + CHARACTER_WIDTH / 2);
    const dy = y - cy;
    if (dx * dx + dy * dy < GEM_SPAWN_CLEAR_PX * GEM_SPAWN_CLEAR_PX) return false;
  }
  for (const [px, py] of placed) {
    if (Math.max(Math.abs(x - px), Math.abs(y - py)) < GEM_SPACING_PX) return false;
  }
  const n = Math.min(s.arcade[AW(ArcadeW.patchCount)] ?? 0, PATCH_MAX);
  for (let i = 0; i < n; i++) {
    const b = AW(ArcadeW.patches) + i * 4;
    const rx = s.arcade[b] ?? 0;
    const ry = s.arcade[b + 1] ?? 0;
    const dx = Math.max(rx - x, 0, x - (rx + (s.arcade[b + 2] ?? 0)));
    const dy = Math.max(ry - y, 0, y - (ry + (s.arcade[b + 3] ?? 0)));
    if (Math.max(dx, dy) < GEM_SPACING_PX) return false;
  }
  return true;
}

/** The gem centres for a round: [left, mirrored right, centre line]. Pure of state except the arena, patches and match seed. */
export function gemPlacement(world: SimWorld, round: number): readonly (readonly [number, number])[] {
  const ar = world.arena;
  const mid = ar.x + Math.trunc(ar.w / 2);
  const rng = seedSfc32(world.state.world[W.matchSeed] ?? 0, `gems.place.${String(round)}`);
  const xMin = ar.x + GEM_EDGE_PX;
  const xMax = mid - Math.trunc(GEM_SPACING_PX / 2);
  const yMin = ar.y + GEM_EDGE_PX;
  const ySpan = ar.h - 2 * GEM_EDGE_PX + 1;
  for (let attempt = 0; attempt < GEM_REDRAWS; attempt++) {
    const lx = xMin + rng.int(xMax - xMin + 1);
    const ly = yMin + rng.int(ySpan);
    const cy = yMin + rng.int(ySpan);
    const left: [number, number] = [lx, ly];
    const right: [number, number] = [2 * mid - lx, ly];
    const centre: [number, number] = [mid, cy];
    if (clearOf(world, lx, ly, []) && clearOf(world, right[0], ly, [left]) && clearOf(world, mid, cy, [left, right])) return [left, right, centre];
  }
  const [fx, fy] = GEM_FALLBACK_SLOTS[0] as readonly [number, number];
  const [cx, cyo] = GEM_FALLBACK_SLOTS[1] as readonly [number, number];
  return [[mid + fx, ar.y + fy], [mid - fx, ar.y + fy], [mid + cx, ar.y + cyo]];
}

function place(world: SimWorld): void {
  const g = world.state.gems;
  const round = world.state.arcade[AW(ArcadeW.round)] ?? 0;
  gemPlacement(world, round).forEach(([x, y], i) => {
    g[i * GEM_STRIDE + GemF.x] = x;
    g[i * GEM_STRIDE + GemF.y] = y;
    g[i * GEM_STRIDE + GemF.taken] = 0;
  });
  g[GEM_WORLD_BASE + GemW.placed] = 1;
}

/** Power kind (0..2) for a pickup of `team`, drawn from its unused kinds; -1 when all are used. Counts the draw. */
function drawKind(s: SimState, team: number): number {
  const used = s.gems[TB(team, GemT.used)] ?? 0;
  const left: number[] = [];
  for (let k = 0; k < GEM_KINDS; k++) if ((used & (1 << k)) === 0) left.push(k);
  if (left.length === 0) return -1;
  const picks = s.gems[GEM_WORLD_BASE + GemW.picks] ?? 0;
  s.gems[GEM_WORLD_BASE + GemW.picks] = picks + 1;
  const k = left[seedSfc32(s.world[W.matchSeed] ?? 0, `gems.pick.${String(picks)}`).int(left.length)] as number;
  s.gems[TB(team, GemT.used)] = used | (1 << k);
  return k;
}

/** A fighter that grew at a wall or the ceiling is moved back inside (it could not walk from outside). */
function keepInArena(world: SimWorld, id: number): void {
  const s = world.state;
  const a = world.arena;
  s.x[id] = Math.min(Math.max(s.x[id] ?? 0, a.x), a.x + a.w - (s.w[id] ?? 0));
  s.y[id] = Math.min(Math.max(s.y[id] ?? 0, a.y), a.y + a.h - (s.h[id] ?? 0));
  s.px[id] = Math.min(Math.max(s.px[id] ?? 0, a.x), a.x + a.w - (s.w[id] ?? 0));
  s.py[id] = Math.min(Math.max(s.py[id] ?? 0, a.y), a.y + a.h - (s.h[id] ?? 0));
}

/** The gem pass (end of the `traps` slot): place at the first fight tick, expire power-ups, then pickups. */
export function stepGems(world: SimWorld, sink: EventSink): void {
  const s = world.state;
  if (s.gems.length === 0 || !isArcade(s)) return;
  const g = now(s);
  for (let team = 0; team < TEAM_COUNT; team++) {
    const until = s.gems[TB(team, GemT.until)] ?? 0;
    if (until !== 0 && g >= until) endGemBuff(s, team);
  }
  if (!inFight(s)) return;
  stepGemEarthAir(world, sink);
  if ((s.gems[GEM_WORLD_BASE + GemW.placed] ?? 0) === 0) place(world);
  const stage = stageOf(s);
  if (stage < 1 || stage > 4) return;
  for (let team = 0; team < TEAM_COUNT; team++) {
    const id = controlledId(world, team);
    if (id < 0 || (s.hp[id] ?? 0) <= 0 || kindOf(s, id) !== stage) continue;
    for (let i = 0; i < GEMS_PER_ROUND; i++) {
      const b = i * GEM_STRIDE;
      if ((s.gems[b + GemF.taken] ?? 0) !== 0) continue;
      const gx = s.gems[b + GemF.x] ?? 0;
      const gy = s.gems[b + GemF.y] ?? 0;
      const half = GEM_BOX_PX / 2;
      const fx = s.x[id] ?? 0;
      const fy = s.y[id] ?? 0;
      if (fx >= gx + half || gx - half >= fx + (s.w[id] ?? 0) || fy >= gy + half || gy - half >= fy + (s.h[id] ?? 0)) continue;
      s.gems[b + GemF.taken] = 1;
      const power = drawKind(s, team);
      if (power >= 0) {
        endGemBuff(s, team); // a second pickup replaces the active power-up
        s.gems[TB(team, GemT.active)] = power + 1;
        if (stage === FIRE && power === GemFire.giant) {
          growGiant(s, id, team);
          keepInArena(world, id);
        }
        s.gems[TB(team, GemT.until)] = g + GEM_BUFF_TICKS;
      }
      sink.emit(id, SimEventKind.gemTaken, { team, gem: i, element: stage, power, x: gx, y: gy });
    }
  }
}
