// How does a target avoid shots? (ideas/done/hard-ai-target-avoidance-by-plan.md; parent ideas/brainstorm/hard-ai-spread.md)
//   tsx tools/sim/hard-target-avoidance.ts [--levels 3:3,3:5] [--seeds 8] [--seed 3001] [--roster legacy|released|full] [--out .scratch/hard-target-avoidance.json]
// Each level pair A:B is a run: side A shoots at side B (the tracked target), every ordered race pairing, Arcade ruleset.
// On every tick where an enemy projectile with non-zero velocity is in flight toward the target, the target's command is
// bucketed (guard press, dash, move only, none). A shot's bucket is the strongest reaction seen while it threatened; its
// outcome is hit (hitConfirmed), blocked (guarded or parried) or miss (gone without either). Read-only: commands are read,
// never changed, and nothing under src/ is touched.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { collectCommands } from '../../src/core/agents/agent';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { SIM_VERSION } from '../../src/core/index';
import { ARCADE_AI_GUARD_AT, ARCADE_AI_KNOBS } from '../../src/core/agents/scripted-ai/arcade-ai-knobs';
import { ARCADE_AI_REFLEX_TICKS, impactIn } from '../../src/core/agents/scripted-ai/arcade-ai';
import { Cmd } from '../../src/core/sim/commands';
import { SimEventKind, type SimEvent } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { EntityFlag, EntityKind, MAX_ENTITIES } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { ARCADE_MAX_TICKS, FULL_RACES, RACES, RELEASED_RACES, makeTeamAgent, xpForLevel } from './run-match';
import { parseSeeds } from './ability-usage';

/** Reactions, weakest first. */
export const BUCKETS = ['none', 'move', 'dash', 'guard'] as const;
export type Bucket = (typeof BUCKETS)[number];
export const OUTCOMES = ['hit', 'blocked', 'miss'] as const;
export type Outcome = (typeof OUTCOMES)[number];

export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface Shot extends Box { readonly vx: number; readonly vy: number; /** Owning entity, when known (used to spot a reused projectile id). */ readonly owner?: number }

/** AI plans a guard press is split into. Inferred from ticks to impact at the first press (the sim exposes no plan). */
export const PLANS = ['reflex', 'parry', 'guard', 'early'] as const;
export type Plan = (typeof PLANS)[number];
/** Latest parry press: Hard's timing knob (index 2, slot 5): the press comes 2 plus a draw below the spread ticks before the hit. */
export const PARRY_MAX_TICKS = 2 + (ARCADE_AI_KNOBS[2][5] - 1);

/** Inferred plan of a guard press landing `ticks` before impact: reflex, else parry window, else guard lead, else early. */
export function planOf(ticks: number): Plan {
  if (ticks <= ARCADE_AI_REFLEX_TICKS) return 'reflex';
  if (ticks <= PARRY_MAX_TICKS) return 'parry';
  if (ticks <= ARCADE_AI_GUARD_AT) return 'guard';
  return 'early';
}

const MOVE_BITS = Cmd.up | Cmd.down | Cmd.left | Cmd.right;

/** Reaction of one command: guard beats dash beats a direction bit beats nothing. */
export function reactionOf(cmd: number): Bucket {
  if ((cmd & Cmd.guard) !== 0) return 'guard';
  if ((cmd & Cmd.dash) !== 0) return 'dash';
  if ((cmd & MOVE_BITS) !== 0) return 'move';
  return 'none';
}

/** The stronger of two reactions (guard > dash > move > none). */
export function strongest(a: Bucket, b: Bucket): Bucket {
  return BUCKETS.indexOf(a) >= BUCKETS.indexOf(b) ? a : b;
}

/**
 * Whether `shot` is a threat to `target`: it moves, heads toward the target's centre (positive dot product) and its line
 * passes within the summed half-extents (mean of w and h, halved, per box) of the target's centre. No square roots.
 */
export function threatens(shot: Shot, target: Box): boolean {
  if (shot.vx === 0 && shot.vy === 0) return false;
  const dx = target.x + target.w / 2 - (shot.x + shot.w / 2);
  const dy = target.y + target.h / 2 - (shot.y + shot.h / 2);
  if (shot.vx * dx + shot.vy * dy <= 0) return false;
  const cross = shot.vx * dy - shot.vy * dx;
  const r = (target.w + target.h) / 4 + (shot.w + shot.h) / 4;
  return cross * cross <= r * r * (shot.vx * shot.vx + shot.vy * shot.vy);
}

/** Bucket of one tick: the reaction in `cmd` when any shot in `shots` threatens `target`, else undefined (not an avoidance tick). */
export function classifyTick(cmd: number, shots: readonly Shot[], target: Box): Bucket | undefined {
  return shots.some((s) => threatens(s, target)) ? reactionOf(cmd) : undefined;
}

export interface Tally {
  /** Avoidance ticks per bucket. */
  ticks: Record<Bucket, number>;
  /** Shots per bucket and outcome. */
  shots: Record<Bucket, Record<Outcome | 'parried', number>>;
  /** Hits from an enemy projectile that was never seen threatening first. */
  unseenHits: number;
  /** Projectile ids freed and respawned within one tick (new owner, or a position jump beyond the speed). */
  idReuse: number;
  /** Shots whose first guard press landed in each inferred plan (sums to the guard bucket's shots plus its unfinished ones). */
  guardPlans: Record<Plan, number>;
  matches: number;
}

export function emptyTally(): Tally {
  const row = (): Record<Outcome | 'parried', number> => ({ hit: 0, blocked: 0, parried: 0, miss: 0 });
  return { ticks: { none: 0, move: 0, dash: 0, guard: 0 }, shots: { none: row(), move: row(), dash: row(), guard: row() }, unseenHits: 0, idReuse: 0, guardPlans: { reflex: 0, parry: 0, guard: 0, early: 0 }, matches: 0 };
}

/** Parses `--levels` "3:3,3:5" into [shooter, target] pairs (each 1..5). */
export function parseLevels(raw: string | undefined): [number, number][] {
  const text = raw ?? '3:3,3:5';
  return text.split(',').map((part) => {
    const m = /^([1-5]):([1-5])$/.exec(part.trim());
    if (m === null) throw new Error(`--levels must be a comma list of A:B with levels 1 to 5, got "${text}"`);
    return [Number(m[1]), Number(m[2])];
  });
}

export function parseSeedStart(raw: string | undefined): number {
  const text = raw ?? '3001';
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text))) throw new Error(`--seed must be a non-negative safe integer, got "${text}"`);
  return Number(text);
}

/** True when `now` is a different projectile than `prev` under the same id: a new owner, or a jump beyond the larger speed. */
export function isIdReuse(prev: Shot, now: Shot): boolean {
  if (prev.owner !== undefined && now.owner !== undefined && prev.owner !== now.owner) return true;
  const dx = now.x - prev.x;
  const dy = now.y - prev.y;
  const speed2 = Math.max(prev.vx * prev.vx + prev.vy * prev.vy, now.vx * now.vx + now.vy * now.vy);
  return dx * dx + dy * dy > speed2 * 1.21 + 1; // 10% slack: positions are floats, so one step is not exactly the speed
}

/**
 * Settles one stepped tick against the shots tracked in `seen`. `enemyPrev` and `enemyNow` are the enemy projectiles before
 * and after the step, `tid` the tracked target. Hits and blocks on a tracked shot are bucketed; a hit on a shot never seen
 * threatening is `unseenHits`; an id freed and respawned in the same tick is `idReuse` (old entry dropped, nothing
 * inherited); a tracked shot that is gone is a miss. Returns true when the match ended this tick.
 */
export function tallyTick(
  seen: Map<number, Bucket>, enemyPrev: ReadonlyMap<number, Shot>, enemyNow: ReadonlyMap<number, Shot>,
  events: readonly SimEvent[], tid: number, tally: Tally,
): boolean {
  let over = false;
  for (const e of events) {
    if (e.kind === SimEventKind.matchEnded) over = true;
    const hit = e.kind === SimEventKind.hitConfirmed;
    const parried = e.kind === SimEventKind.parried;
    const blocked = e.kind === SimEventKind.guarded || parried;
    const src = e.sourceId;
    if ((!hit && !blocked) || e['target'] !== tid || !enemyPrev.has(src)) continue;
    const b2 = seen.get(src);
    if (b2 === undefined) { if (hit) tally.unseenHits++; continue; }
    tally.shots[b2][hit ? 'hit' : 'blocked']++;
    if (parried) tally.shots[b2].parried++;
    seen.delete(src);
  }
  for (const [id, b2] of [...seen]) {
    const prev = enemyPrev.get(id);
    const cur = enemyNow.get(id);
    if (cur === undefined) { tally.shots[b2].miss++; seen.delete(id); continue; }
    if (prev !== undefined && isIdReuse(prev, cur)) { tally.idReuse++; seen.delete(id); }
  }
  return over;
}

/** Counts, once per shot, the inferred plan of the first guard press made while `shot` threatens `target`. `pressed` holds shot ids already counted. */
export function notePress(pressed: Set<number>, id: number, shot: Shot, target: Box, cmd: number, tally: Tally): void {
  if ((cmd & Cmd.guard) === 0 || pressed.has(id) || !threatens(shot, target)) return;
  pressed.add(id);
  tally.guardPlans[planOf(impactIn(target, shot, ARCADE_AI_GUARD_AT + 2))]++;
}

export function runLevels(shooter: number, targetLevel: number, seeds: number, seed: number, races: readonly string[]): Tally {
  const tally = emptyTally();
  for (const a of races) {
    for (const b of races) {
      if (a === b) continue;
      for (let k = 0; k < seeds; k++) {
        const xp = xpForLevel(1);
        const aFirst = k % 2 === 0;
        const rosterA = [{ character: characterId(a), xp }];
        const rosterB = [{ character: characterId(b), xp }];
        const world = createMatch({
          simVersion: SIM_VERSION, seed: seed + k, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
          chapter: 1, difficulty: 1, p1: aFirst ? rosterA : rosterB, p2: aFirst ? rosterB : rosterA,
        });
        const s = world.state;
        const shooterSide = aFirst ? 0 : 1;
        const targetSide = 1 - shooterSide;
        const agentA = makeTeamAgent('scripted', [a], b, shooterSide, shooter);
        const agentB = makeTeamAgent('scripted', [b], a, targetSide, targetLevel);
        const agents: [typeof agentA, typeof agentA] = shooterSide === 0 ? [agentA, agentB] : [agentB, agentA];
        let tid = -1;
        for (let id = 0; id < MAX_ENTITIES; id++) {
          if (s.kind[id] === EntityKind.character && ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0 && s.team[id] === targetSide) { tid = id; break; }
        }
        if (tid < 0) continue;
        tally.matches++;
        const seen = new Map<number, Bucket>();
        const pressed = new Set<number>();
        const box = (i: number): Box => ({ x: s.x[i] ?? 0, y: s.y[i] ?? 0, w: s.w[i] ?? 0, h: s.h[i] ?? 0 });
        for (let t = 0; t < ARCADE_MAX_TICKS; t++) {
          const cmds = collectCommands(world, agents);
          const cmd = cmds[targetSide] ?? 0;
          const enemy = new Map<number, Shot>();
          for (let i = 0; i < MAX_ENTITIES; i++) {
            if (s.kind[i] === EntityKind.projectile && s.team[i] !== targetSide) enemy.set(i, { ...box(i), vx: s.vx[i] ?? 0, vy: s.vy[i] ?? 0, owner: s.owner[i] ?? -1 });
          }
          const target = box(tid);
          const bucket = classifyTick(cmd, [...enemy.values()], target);
          if (bucket !== undefined) {
            tally.ticks[bucket]++;
            for (const [id, shot] of enemy) if (threatens(shot, target)) {
              seen.set(id, strongest(seen.get(id) ?? 'none', reactionOf(cmd)));
              notePress(pressed, id, shot, target, cmd, tally);
            }
          }
          const events = step(world, cmds);
          const now = new Map<number, Shot>();
          for (let i = 0; i < MAX_ENTITIES; i++) {
            if (s.kind[i] === EntityKind.projectile && s.team[i] !== targetSide) now.set(i, { ...box(i), vx: s.vx[i] ?? 0, vy: s.vy[i] ?? 0, owner: s.owner[i] ?? -1 });
          }
          for (const id of [...pressed]) if (!now.has(id)) pressed.delete(id);
          if (tallyTick(seen, enemy, now, events, tid, tally)) break;
        }
      }
    }
  }
  return tally;
}

/** Table lines for one run: per bucket the avoidance ticks, shots, and the hit, blocked (guarded or parried), parry and miss shares. */
export function formatTally(label: string, t: Tally): string[] {
  const lines = [`${label}  (matches ${String(t.matches)}, unseen hits ${String(t.unseenHits)}, id reuse ${String(t.idReuse)})`, 'reaction  ticks    shots   hit%   blocked%  parry%  miss%'];
  for (const b of BUCKETS) {
    const o = t.shots[b];
    const n = o.hit + o.blocked + o.miss;
    const pct = (x: number): string => (n === 0 ? '    -' : `${((x / n) * 100).toFixed(1).padStart(5)}`);
    lines.push(`${b.padEnd(9)} ${String(t.ticks[b]).padStart(7)} ${String(n).padStart(8)}  ${pct(o.hit)}  ${pct(o.blocked)}  ${pct(o.parried)}     ${pct(o.miss)}`);
  }
  lines.push(`guard presses by plan (inferred from ticks to impact): ${PLANS.map((p) => `${p} ${String(t.guardPlans[p])}`).join(', ')}`);
  const all = BUCKETS.reduce((n, b) => n + t.shots[b].hit + t.shots[b].blocked + t.shots[b].miss, 0);
  const hits = BUCKETS.reduce((n, b) => n + t.shots[b].hit, 0);
  lines.push(`all shots ${String(all)}, hit rate ${all === 0 ? '-' : ((hits / all) * 100).toFixed(1)}%`);
  const allU = all + t.unseenHits;
  lines.push(`incl. unseen hits: shots ${String(allU)}, hit rate ${allU === 0 ? '-' : (((hits + t.unseenHits) / allU) * 100).toFixed(1)}%, id reuse ${String(t.idReuse)}`);
  return lines;
}

function main(): void {
  let values: Record<string, string | undefined>;
  let levels: [number, number][];
  let seeds: number;
  let seed: number;
  try {
    values = parseArgs({ options: { levels: { type: 'string' }, seeds: { type: 'string' }, seed: { type: 'string' }, roster: { type: 'string' }, out: { type: 'string' } } }).values;
    levels = parseLevels(values.levels);
    seeds = parseSeeds(values.seeds);
    seed = parseSeedStart(values.seed);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(2);
  }
  const races = values.roster === 'full' ? FULL_RACES : values.roster === 'released' ? RELEASED_RACES : RACES;
  const results = levels.map(([a, b]) => ({ shooter: a, target: b, tally: runLevels(a, b, seeds, seed, races) }));
  const table: string[] = [`Target avoidance (arcade, ${String(seeds)} seeds from ${String(seed)}, ${String(races.length)} races, ordered pairings; estimates)`];
  for (const r of results) table.push('', ...formatTally(`L${String(r.shooter)} shooter vs L${String(r.target)} target`, r.tally));
  console.log(table.join('\n'));
  const path = values.out ?? '.scratch/hard-target-avoidance.json';
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ seeds, seed, races: races.length, results }, null, 2));
  writeFileSync(path.replace(/\.json$/, '.txt'), table.join('\n') + '\n');
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
