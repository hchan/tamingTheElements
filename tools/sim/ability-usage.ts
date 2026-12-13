// Ability usage metrics (headless, docs/TESTING.md "Ability usage metrics"): per hero and slot, how often is each ability cast?
//   tsx tools/sim/ability-usage.ts [--ruleset arcade|classic] [--seeds 4] [--seed 1] [--ai-level 3] [--level-a N --level-b N [--track a|b]] [--roster legacy|released|full] [--out out/ability-usage.json] [--compare other.json]
// Plays every 1v1 pairing with the scripted AI. A cast is a rise of the slot's cooldown deadline (`SimState.abil`), which
// covers buffs, heals and Dash-like slots that raise no projectile or hit event. Uptime is the share of ticks the slot's
// active count is above zero (a projectile or melee box in flight) or, for a buff, its status is on the hero. Hits and damage come from Arcade `hitConfirmed` events
// (Classic has none for melee, so Classic reports casts and uptime only). Read-only: it never touches src/core.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { collectCommands } from '../../src/core/agents/agent';
import { ARCADE_SNAG_SLOT, SNAG_ABILITY } from '../../src/core/data/arcade';
import { CHARACTERS, getCharacter } from '../../src/core/data/characters';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { SIM_VERSION } from '../../src/core/index';
import { SimEventKind, type SimEvent } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { ABILITY_DEFS } from '../../src/core/sim/systems/projectile';
import { StatusId } from '../../src/core/sim/systems/status';
import { EntityFlag, EntityKind, MAX_ENTITIES, STATUS_SLOTS, STATUS_STRIDE, cooldownIdx, countIdx } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { ARCADE_MAX_TICKS, DEFAULT_MAX_TICKS, FULL_RACES, RACES, RELEASED_RACES, makeTeamAgent, xpForLevel } from './run-match';

export type UsageRuleset = 'arcade' | 'classic';
/** Slots measured: the two ability slots of a hero (slot 2 is Capture/Snag, scored elsewhere). */
export const SLOTS = 2;
const TICKS_PER_MINUTE = 3000;

/** Buff abilities and the status each applies (the same table as systems/status.ts BUFF_STATUS, which is not exported). */
const BUFF_STATUS: Readonly<Record<string, number>> = {
  adrenaline: StatusId.adrenaline, 'fire-dance': StatusId.fireDance, 'rock-armour': StatusId.rockArmour, 'translucent-flame': StatusId.translucent, fade: StatusId.translucent,
};

/** Whether entity `id` carries status `statusId` now. */
function hasStatus(status: Int32Array, id: number, statusId: number): boolean {
  for (let k = 0; k < STATUS_SLOTS; k++) if (status[(id * STATUS_SLOTS + k) * STATUS_STRIDE] === statusId) return true;
  return false;
}

export interface SlotUsage {
  readonly race: string;
  readonly slot: number;
  readonly ability: string;
  readonly kind: string;
  /** Fighter-matches played (one per hero per match). */
  matches: number;
  /** Fighter-ticks in the match. */
  ticks: number;
  casts: number;
  /** Ticks the active count was above zero or the buff's status was on. */
  activeTicks: number;
  hits: number;
  damage: number;
  /** Sum over casts of the distance (world units) to the nearest other fighter at the tick the cast was seen. */
  distSum?: number;
}

export type Verdict = 'dead' | 'rare' | 'ok' | 'overused';
export interface UsageRow extends SlotUsage {
  readonly castsPerMinute: number;
  readonly uptime: number;
  readonly hitsPerCast: number;
  /** Damage dealt per cast (0 when the slot never cast). */
  readonly damagePerCast: number;
  /** Damage per confirmed hit (0 without hits). damagePerCast = hitsPerCast * damagePerHit. */
  readonly damagePerHit: number;
  /** Mean distance to the foe at cast (world units; 0 without casts). */
  readonly meanCastDistance: number;
  /** Share of this hero's casts that went to this slot. */
  readonly castShare: number;
  readonly verdict: Verdict;
}

/** Below DEAD_PER_MIN casts a minute a slot is dead, below RARE_PER_MIN rare; a slot with over OVERUSED_SHARE of the hero's casts is overused. */
export const DEAD_PER_MIN = 0.3;
export const RARE_PER_MIN = 2;
export const OVERUSED_SHARE = 0.85;

/** `arcade`: Snag (entangling-vines) replaces the hero's data ability on its ARCADE_SNAG_SLOT slot (systems/ability-info.ts slotAbility). */
export function emptyUsage(races: readonly string[] = RACES, arcade = false): Map<string, SlotUsage[]> {
  const out = new Map<string, SlotUsage[]>();
  for (const r of races) {
    out.set(
      r,
      getCharacter(characterId(r))
        .abilities.slice(0, SLOTS)
        .map((dataId, slot) => {
          const id = arcade && ARCADE_SNAG_SLOT[r] === slot ? SNAG_ABILITY : dataId;
          return {
          race: r, slot, ability: id, kind: ABILITY_DEFS.find((d) => d.id === id)?.kind ?? 'other',
          matches: 0, ticks: 0, casts: 0, activeTicks: 0, hits: 0, damage: 0, distSum: 0,
          };
        }),
    );
  }
  return out;
}

/** Verdicts for one hero's slots (all rows of the same race). */
export function judge(rows: readonly SlotUsage[]): UsageRow[] {
  const totalCasts = rows.reduce((n, r) => n + r.casts, 0);
  return rows.map((r) => {
    const castsPerMinute = r.ticks === 0 ? 0 : (r.casts / r.ticks) * TICKS_PER_MINUTE;
    const castShare = totalCasts === 0 ? 0 : r.casts / totalCasts;
    const verdict: Verdict =
      castsPerMinute < DEAD_PER_MIN ? 'dead' : castsPerMinute < RARE_PER_MIN ? 'rare' : rows.length > 1 && castShare > OVERUSED_SHARE ? 'overused' : 'ok';
    return {
      ...r, castsPerMinute, uptime: r.ticks === 0 ? 0 : r.activeTicks / r.ticks, hitsPerCast: r.casts === 0 ? 0 : r.hits / r.casts, damagePerCast: r.casts === 0 ? 0 : r.damage / r.casts, damagePerHit: r.hits === 0 ? 0 : r.damage / r.hits, meanCastDistance: r.casts === 0 ? 0 : (r.distSum ?? 0) / r.casts, castShare, verdict,
    };
  });
}

/** Distance from entity `id` to the nearest other entity in `ids` (0 when there is none). */
export function foeDistance(x: ArrayLike<number>, y: ArrayLike<number>, id: number, ids: readonly number[]): number {
  let best = -1;
  for (const o of ids) {
    if (o === id) continue;
    const d = Math.sqrt(((x[o] ?? 0) - (x[id] ?? 0)) ** 2 + ((y[o] ?? 0) - (y[id] ?? 0)) ** 2);
    if (best < 0 || d < best) best = d;
  }
  return best < 0 ? 0 : best;
}

export interface Split {
  /** Change (b minus a) of damage per cast, split exactly: dpc = hitsPerCast * damagePerHit. */
  readonly dDamagePerCast: number;
  /** Part of the change from hit rate (hits per cast) at a's damage per hit. */
  readonly fromHitRate: number;
  /** Part of the change from damage per hit at b's hit rate. */
  readonly fromDamagePerHit: number;
  readonly dHitRate: number;
  readonly dDamagePerHit: number;
  readonly dDistance: number;
}

/** Splits the damage-per-cast change between two runs of one slot into a hit-rate part and a damage-per-hit part (exact: the parts sum to dDamagePerCast). */
export function splitDelta(a: UsageRow, b: UsageRow): Split {
  const fromHitRate = (b.hitsPerCast - a.hitsPerCast) * a.damagePerHit;
  const fromDamagePerHit = b.hitsPerCast * (b.damagePerHit - a.damagePerHit);
  return {
    dDamagePerCast: b.damagePerCast - a.damagePerCast, fromHitRate, fromDamagePerHit,
    dHitRate: b.hitsPerCast - a.hitsPerCast, dDamagePerHit: b.damagePerHit - a.damagePerHit, dDistance: b.meanCastDistance - a.meanCastDistance,
  };
}

/** Non-slot moves per hero, counted from sim events (docs/ABILITY-AUDIT.md finding 7): dash, parry, guard (a blocked hit), weather call, charge. */
export interface MoveUsage {
  readonly race: string;
  matches: number;
  ticks: number;
  dashes: number;
  parries: number;
  guards: number;
  weather: number;
  charges: number;
}

export function emptyMoves(races: readonly string[] = RACES): Map<string, MoveUsage> {
  return new Map(races.map((race) => [race, { race, matches: 0, ticks: 0, dashes: 0, parries: 0, guards: 0, weather: 0, charges: 0 }]));
}

/** Books one event on the hero it belongs to: the actor (`sourceId`) for dashed, weatherChanged and chargeStarted; the defender (`target`) for parried and guarded. */
export function countMoveEvent(e: SimEvent, raceOf: (id: number) => MoveUsage | undefined): void {
  const k = e.kind;
  if (k === SimEventKind.dashed) { const m = raceOf(e.sourceId); if (m) m.dashes++; }
  else if (k === SimEventKind.chargeStarted) { const m = raceOf(e.sourceId); if (m) m.charges++; }
  else if (k === SimEventKind.weatherChanged) { const m = raceOf(e.sourceId); if (m) m.weather++; }
  else if (k === SimEventKind.parried) { const m = raceOf(e['target'] ?? -1); if (m) m.parries++; }
  else if (k === SimEventKind.guarded) { const m = raceOf(e['target'] ?? -1); if (m) m.guards++; }
}

/** AI level of the pairing's race `a` and race `b` when the sides (p1 = side a, p2 = side b) have their own levels; race `a` plays p1 when `aFirst`. */
export function raceLevels(aFirst: boolean, levelSideA: number, levelSideB: number): { a: number; b: number } {
  return aFirst ? { a: levelSideA, b: levelSideB } : { a: levelSideB, b: levelSideA };
}

/** Per-side AI levels (side a = p1, side b = p2). `track` limits the rows to the fighters of one side (default: both sides). */
export interface SideOptions { readonly levelB?: number; readonly track?: 'a' | 'b' }

const CHARACTER_IDS: readonly string[] = CHARACTERS.map((c) => c.id);

export function measure(ruleset: UsageRuleset, seeds: number, seed: number, aiLevel: number, races: readonly string[] = RACES, moves?: Map<string, MoveUsage>, sides: SideOptions = {}): Map<string, SlotUsage[]> {
  const arcade = ruleset === 'arcade';
  const out = emptyUsage(races, arcade);
  const maxTicks = arcade ? ARCADE_MAX_TICKS : DEFAULT_MAX_TICKS;
  races.forEach((a, i) => {
    for (const b of races.slice(i + 1)) {
      for (let k = 0; k < seeds; k++) {
        const xp = xpForLevel(arcade ? 1 : 5);
        const aFirst = k % 2 === 0;
        const rosterA = [{ character: characterId(a), xp }];
        const rosterB = [{ character: characterId(b), xp }];
        const world = createMatch({
          simVersion: SIM_VERSION, seed: seed + k, flags: arcade ? { ...DEFAULT_SIM_FLAGS, rulesetArcade: true } : DEFAULT_SIM_FLAGS,
          chapter: 1, difficulty: 1, p1: aFirst ? rosterA : rosterB, p2: aFirst ? rosterB : rosterA,
        });
        const s = world.state;
        const lv = raceLevels(aFirst, aiLevel, sides.levelB ?? aiLevel);
        const agentA = makeTeamAgent('scripted', [a], b, aFirst ? 0 : 1, lv.a);
        const agentB = makeTeamAgent('scripted', [b], a, aFirst ? 1 : 0, lv.b);
        const agents: [typeof agentA, typeof agentA] = aFirst ? [agentA, agentB] : [agentB, agentA];
        const fighters: { id: number; rows: SlotUsage[]; last: number[] }[] = [];
        for (let id = 0; id < MAX_ENTITIES; id++) {
          // Kind 0 is the character kind, so free slots read as characters too: require the alive flag.
          if (s.kind[id] !== EntityKind.character || ((s.flags[id] ?? 0) & EntityFlag.alive) === 0) continue;
          const race = CHARACTER_IDS[s.defId[id] ?? 0] ?? '';
          const rows = out.get(race);
          if (rows === undefined) continue;
          if (sides.track !== undefined && (race === a) !== (aFirst === (sides.track === 'a'))) continue;
          rows.forEach((r) => r.matches++);
          const mv = moves?.get(CHARACTER_IDS[s.defId[id] ?? 0] ?? '');
          if (mv) mv.matches++;
          fighters.push({ id, rows, last: rows.map((_, slot) => s.abil[cooldownIdx(id, slot)] ?? 0) });
        }
        for (let t = 0; t < maxTicks; t++) {
          const events = step(world, collectCommands(world, agents));
          let over = false;
          if (moves) {
            for (const f of fighters) { const mv = moves.get(CHARACTER_IDS[s.defId[f.id] ?? 0] ?? ''); if (mv) mv.ticks++; }
            for (const e of events) countMoveEvent(e, (id) => moves.get(CHARACTER_IDS[s.defId[id] ?? 0] ?? ''));
          }
          for (const e of events) {
            if (e.kind === SimEventKind.matchEnded) over = true;
            if (e.kind !== SimEventKind.hitConfirmed) continue;
            const f = fighters.find((x) => x.id === e['attacker']);
            const slot = f?.rows.findIndex((r) => ABILITY_DEFS.findIndex((d) => d.id === r.ability) === e['ability']) ?? -1;
            const row = f?.rows[slot];
            if (row !== undefined) {
              row.hits++;
              row.damage += e['amount'] ?? 0;
            }
          }
          for (const f of fighters) {
            f.rows.forEach((row, slot) => {
              const cd = s.abil[cooldownIdx(f.id, slot)] ?? 0;
              if (cd > (f.last[slot] ?? 0)) {
                row.casts++;
                row.distSum = (row.distSum ?? 0) + foeDistance(s.x, s.y, f.id, fighters.map((x) => x.id));
              }
              f.last[slot] = cd;
              row.ticks++;
              const buff = BUFF_STATUS[row.ability];
              if ((s.abil[countIdx(f.id, slot)] ?? 0) > 0 || (buff !== undefined && hasStatus(s.status, f.id, buff))) row.activeTicks++;
            });
          }
          if (over) break;
        }
      }
    }
  });
  return out;
}

export function report(res: Map<string, SlotUsage[]>): { rows: UsageRow[]; dead: UsageRow[]; overused: UsageRow[] } {
  const rows = [...res.values()].flatMap((r) => judge(r));
  return { rows, dead: rows.filter((r) => r.verdict === 'dead'), overused: rows.filter((r) => r.verdict === 'overused') };
}

export interface LevelDelta {
  readonly race: string;
  readonly slot: number;
  readonly ability: string;
  readonly a: number;
  readonly b: number;
  /** b minus a, damage per cast. */
  readonly delta: number;
}

/** Pairs rows of two runs (for example two AI levels) by race and slot; rows present in only one run are skipped. */
export function compareLevels(a: readonly UsageRow[], b: readonly UsageRow[]): LevelDelta[] {
  const byKey = new Map(b.map((r) => [`${r.race}/${String(r.slot)}`, r]));
  const out: LevelDelta[] = [];
  for (const r of a) {
    const o = byKey.get(`${r.race}/${String(r.slot)}`);
    if (o !== undefined) out.push({ race: r.race, slot: r.slot, ability: r.ability, a: r.damagePerCast, b: o.damagePerCast, delta: o.damagePerCast - r.damagePerCast });
  }
  return out;
}

/** Rows of a JSON file written by this tool's `--out`; throws a clear error on a file without a `rows` array. */
export function parseUsageRows(text: string): UsageRow[] {
  const data = JSON.parse(text) as { rows?: unknown };
  if (!Array.isArray(data.rows)) throw new Error('--compare file has no "rows" array (expected the JSON written by --out)');
  return data.rows as UsageRow[];
}

/** Table lines for `--compare`: damage per cast of the base file (a) and this run (b), delta = b minus a, plus the mean absolute delta. */
export function formatCompare(deltas: readonly LevelDelta[]): string[] {
  const lines = ['race            slot ability            base dmg/cast  this dmg/cast  delta'];
  for (const d of deltas) lines.push(`${d.race.padEnd(15)} ${String(d.slot)}    ${d.ability.padEnd(18)} ${d.a.toFixed(1).padStart(13)}  ${d.b.toFixed(1).padStart(13)}  ${(d.delta >= 0 ? '+' : '') + d.delta.toFixed(1)}`);
  const mean = deltas.length === 0 ? 0 : deltas.reduce((n, d) => n + Math.abs(d.delta), 0) / deltas.length;
  lines.push(`Mean absolute damagePerCast delta over ${String(deltas.length)} slots: ${mean.toFixed(2)}`);
  return lines;
}

/** Per fighter-minute rates of the non-slot moves. */
export function perMinute(m: MoveUsage, n: number): number {
  return m.ticks === 0 ? 0 : (n / m.ticks) * TICKS_PER_MINUTE;
}

/** Parse `--seeds`: a positive integer, else throw a clear error (NaN used to run zero matches silently). */
export function parseSeeds(raw: string | undefined): number {
  if (raw === undefined) return 4;
  const n = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n <= 0) throw new Error(`--seeds must be a positive integer, got "${raw}"`);
  return n;
}

/** Allowed `--roster` values; `legacy` is the default RACES set. */
export const ROSTERS: readonly string[] = ['legacy', 'released', 'full'];

/** Read and parse a `--compare` file up front, so a bad path fails before any measuring. */
export function loadCompareRows(path: string): UsageRow[] {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (e) {
    throw new Error(`--compare file is not readable: ${path} (${(e as Error).message})`, { cause: e });
  }
  try {
    return parseUsageRows(text);
  } catch (e) {
    throw new Error(`--compare file is not valid ability-usage JSON: ${path} (${(e as Error).message})`, { cause: e });
  }
}

export interface UsageArgs { seed: number; aiLevel: number; ruleset: UsageRuleset; levelB?: number; track?: 'a' | 'b' }

/** Validate `--seed` (digits), `--ai-level` (1..5) and `--ruleset` (arcade|classic); throws a message naming the flag. */
export function parseUsageArgs(values: { seed?: string; 'ai-level'?: string; ruleset?: string; 'level-a'?: string; 'level-b'?: string; track?: string; roster?: string }): UsageArgs {
  if (values.roster !== undefined && !ROSTERS.includes(values.roster)) throw new Error(`--roster must be one of ${ROSTERS.join(', ')}, got "${values.roster}"`);
  const seedRaw = values.seed ?? '1';
  if (!/^\d+$/.test(seedRaw.trim()) || !Number.isSafeInteger(Number(seedRaw))) throw new Error(`--seed must be a non-negative safe integer, got "${seedRaw}"`);
  const levelRaw = values['level-a'] ?? values['ai-level'] ?? '3';
  const aiLevel = Number(levelRaw);
  const flag = values['level-a'] !== undefined ? '--level-a' : '--ai-level';
  if (!/^\d+$/.test(levelRaw) || aiLevel < 1 || aiLevel > 5) throw new Error(`${flag} must be an integer from 1 to 5, got "${levelRaw}"`);
  let levelB: number | undefined;
  if (values['level-b'] !== undefined) {
    levelB = Number(values['level-b']);
    if (!/^\d+$/.test(values['level-b']) || levelB < 1 || levelB > 5) throw new Error(`--level-b must be an integer from 1 to 5, got "${values['level-b']}"`);
  }
  const track = values.track;
  if (track !== undefined && track !== 'a' && track !== 'b') throw new Error(`--track must be a or b, got "${track}"`);
  const ruleset = values.ruleset ?? 'arcade';
  if (ruleset !== 'arcade' && ruleset !== 'classic') throw new Error(`--ruleset must be arcade or classic, got "${ruleset}"`);
  return { seed: Number(seedRaw), aiLevel, ruleset, ...(levelB !== undefined ? { levelB } : {}), ...(track !== undefined ? { track } : {}) };
}

function parseCli() {
  return parseArgs({ options: { ruleset: { type: 'string' }, seeds: { type: 'string' }, seed: { type: 'string' }, 'ai-level': { type: 'string' }, 'level-a': { type: 'string' }, 'level-b': { type: 'string' }, track: { type: 'string' }, roster: { type: 'string' }, out: { type: 'string' }, compare: { type: 'string' } } }).values;
}

function main(): void {
  let values: ReturnType<typeof parseCli>;
  try {
    values = parseCli();
  } catch (e) {
    console.error((e as Error).message);
    process.exit(2);
  }
  let seeds: number;
  let args: UsageArgs;
  try {
    seeds = parseSeeds(values.seeds);
    args = parseUsageArgs(values);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(2);
  }
  let compareBase: UsageRow[] | undefined;
  if (values.compare !== undefined) {
    try {
      compareBase = loadCompareRows(values.compare);
    } catch (e) {
      console.error((e as Error).message);
      process.exit(2);
    }
  }
  const { ruleset } = args;
  const rosterName = values.roster ?? 'legacy';
  const races = values.roster === 'full' ? FULL_RACES : values.roster === 'released' ? RELEASED_RACES : RACES;
  const moves = emptyMoves(races);
  const res = measure(ruleset, seeds, args.seed, args.aiLevel, races, moves, { ...(args.levelB !== undefined ? { levelB: args.levelB } : {}), ...(args.track !== undefined ? { track: args.track } : {}) });
  const { rows, dead, overused } = report(res);
  console.log(`Ability usage (${ruleset}, roster ${rosterName}, ${String(seeds)} seeds x 66 pairings, scripted AI). casts/min = rises of the cooldown deadline per fighter-minute.`);
  console.log('race            slot ability            kind    casts  /min  uptime  hits  hit/cast  dmg    dmg/cast share  verdict');
  for (const r of rows) {
    console.log(`${r.race.padEnd(15)} ${String(r.slot)}    ${r.ability.padEnd(18)} ${r.kind.padEnd(7)} ${String(r.casts).padStart(5)} ${r.castsPerMinute.toFixed(1).padStart(5)} ${(r.uptime * 100).toFixed(0).padStart(5)}% ${String(r.hits).padStart(5)} ${r.hitsPerCast.toFixed(2).padStart(8)} ${String(Math.round(r.damage)).padStart(6)} ${r.damagePerCast.toFixed(1).padStart(8)} ${(r.castShare * 100).toFixed(0).padStart(4)}%  ${r.verdict}`);
  }
  console.log(`\nDead: ${dead.map((r) => `${r.race}/${r.ability}`).join(', ') || 'none'}`);
  console.log(`Overused: ${overused.map((r) => `${r.race}/${r.ability}`).join(', ') || 'none'}`);
  console.log('\nNon-slot moves, per fighter-minute (from dashed, parried, guarded, weatherChanged, chargeStarted events; Classic has none of these).');
  console.log('race            dash  parry  guard  weather  charge');
  for (const m of moves.values()) {
    console.log(`${m.race.padEnd(15)} ${perMinute(m, m.dashes).toFixed(1).padStart(5)} ${perMinute(m, m.parries).toFixed(1).padStart(6)} ${perMinute(m, m.guards).toFixed(1).padStart(6)} ${perMinute(m, m.weather).toFixed(2).padStart(8)} ${perMinute(m, m.charges).toFixed(2).padStart(7)}`);
  }
  if (values.compare !== undefined && compareBase !== undefined) {
    console.log(`\nCompare with ${values.compare} (delta = this run minus the file, damagePerCast):`);
    const base = compareBase;
    for (const line of formatCompare(compareLevels(base, rows))) console.log(line);
    console.log('\nSplit of the damagePerCast delta (this minus file): hit/cast and dmg/hit changes, the part from each, mean cast distance change.');
    console.log('race            slot ability            d dmg/cast  from hit/cast  from dmg/hit  d hit/cast  d dmg/hit  d dist');
    const byKey = new Map(rows.map((r) => [`${r.race}/${String(r.slot)}`, r]));
    for (const a of base) {
      const b = byKey.get(`${a.race}/${String(a.slot)}`);
      if (b === undefined || a.damagePerHit === undefined) continue;
      const d = splitDelta(a, b);
      const f = (n: number, w: number): string => n.toFixed(2).padStart(w);
      console.log(`${a.race.padEnd(15)} ${String(a.slot)}    ${a.ability.padEnd(18)} ${f(d.dDamagePerCast, 10)}  ${f(d.fromHitRate, 13)}  ${f(d.fromDamagePerHit, 12)}  ${f(d.dHitRate, 10)}  ${f(d.dDamagePerHit, 9)}  ${f(d.dDistance, 6)}`);
    }
  }
  const path = values.out ?? 'out/ability-usage.json';
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ ruleset, seeds, rows, dead: dead.map((r) => `${r.race}/${r.ability}`), overused: overused.map((r) => `${r.race}/${r.ability}`), moves: [...moves.values()] }, null, 2));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
