// One headless match (`runMatch`) of the match runner (split from run-match.ts; pure move).
import { type Agent, collectCommands } from '../../src/core/agents/agent';
import { overrideSharperFixes } from '../../src/core/agents/scripted-ai/arcade-sharper';
import { overrideStandStillFixes } from '../../src/core/agents/scripted-ai/arcade-stand-still';
import { ASSIST_ENABLED } from '../../src/core/data/arcade-assist';
import { MAGIC_ENABLED } from '../../src/core/data/arcade-magic';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS, assertNoTesterFlags } from '../../src/core/flags';
import { sharperOverride, standStillOverride } from './ai-knob-override';
import { applySimFlagOverride } from './sim-flag-override';
import { SIM_VERSION } from '../../src/core/index';
import { type SimEvent, SimEventKind } from '../../src/core/sim/events';
import { createMatch, type MatchSetup } from '../../src/core/sim/match';
import { EntityKind, MAX_ENTITIES } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { RANGED } from '../../src/core/sim/systems/arcade/meter';
import { CHARGE_DEF, SUPER_DEF, TRAP_BOMB_DEF, TRAP_MAW_DEF, TRAP_SPIKE_DEF, TRAP_TUSK_DEF } from '../../src/core/sim/systems/arcade/hit';
import { ABILITY_DEFS } from '../../src/core/sim/systems/projectile';
import { reduceFunMetrics } from './fun-metrics';
import { makeTeamAgent, withoutTraps } from './run-match-agents';
import {
  ARCADE_MAX_TICKS,
  CHARGE_SOURCE,
  DEFAULT_MAX_TICKS,
  DEFAULT_STALEMATE_TICKS,
  RACES,
  SUPER_SOURCE,
  TRAP_BOMB_SOURCE,
  TRAP_MAW_SOURCE,
  TRAP_SPIKE_SOURCE,
  TRAP_TUSK_SOURCE,
  UNATTRIBUTED,
  type EndReason,
  type MatchOptions,
  type MatchResult,
  partnerOffsets,
  r3,
  xpForLevel,
} from './run-match-types';

function teamHp(world: ReturnType<typeof createMatch>, team: number): number {
  const s = world.state;
  let sum = 0;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (s.kind[id] === EntityKind.character && s.team[id] === team) sum += Math.max(0, s.hp[id] ?? 0);
  }
  return sum;
}

type Roster = { character: ReturnType<typeof characterId>; xp: number }[];

function buildSetup(o: MatchOptions, arcade: boolean): { setup: MatchSetup; rosterA: Roster; rosterB: Roster } {
  const xp = xpForLevel(o.level);
  // A 2v2 partner is the race half the list on: the pairings play neighbours (a against a + 1), so the partners never
  // repeat a race of the other side (a mirror of identical bots stands on one spot and its shots cancel forever).
  // 3v3 (WP-arcade-3v3): the two partners are a third and two thirds of the list on, on the same reasoning.
  const list = o.races ?? RACES;
  const offsets = partnerOffsets(list.length, o.teamSize ?? 1);
  const roster = (race: string): { character: ReturnType<typeof characterId>; xp: number }[] =>
    [race, ...offsets.map((k) => list[(list.indexOf(race) + k) % list.length] ?? race)].map((r) => ({
      character: characterId(r),
      xp,
    }));
  const rosterA = o.rosterA === undefined ? roster(o.raceA) : o.rosterA.map((r) => ({ character: characterId(r), xp }));
  const rosterB = o.rosterB === undefined ? roster(o.raceB) : o.rosterB.map((r) => ({ character: characterId(r), xp }));
  // As the launcher (`arcadeSetup`): an Arcade team fight sets yAssist while the switch is on; `TTE_SIM_FLAGS=yAssist=0` turns it off.
  const assist = ASSIST_ENABLED && (rosterA.length > 1 || rosterB.length > 1) ? { yAssist: true } : {};
  const setup: MatchSetup = {
    simVersion: SIM_VERSION,
    seed: o.seed,
    flags: applySimFlagOverride(arcade ? { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true, ...assist, ...(o.cc === true ? { withCrowdControl: true } : {}) } : DEFAULT_SIM_FLAGS),
    chapter: 1,
    difficulty: arcade ? 1 : o.difficulty, // Arcade ignores difficulty for stats (FUN-DESIGN 2.11)
    p1: o.aIsTeam0 ? rosterA : rosterB,
    p2: o.aIsTeam0 ? rosterB : rosterA,
  };
  return { setup, rosterA, rosterB };
}

/** Books one damage amount against its ability name, the victim's team and the per-side totals. */
function recordDamage(
  acc: { byAbility: Record<string, number>; bySide: { a: number; b: number }; evented: number[] },
  name: string,
  amount: number,
  victim: number,
  teamA: number,
): void {
  acc.byAbility[name] = (acc.byAbility[name] ?? 0) + amount;
  acc.evented[victim] = (acc.evented[victim] ?? 0) + amount;
  acc.bySide[victim === teamA ? 'b' : 'a'] += amount;
}

export function runMatch(o: MatchOptions): MatchResult {
  const arcade = o.ruleset === 'arcade';
  // A 2v2 round runs to its timer more often (two life bars, bench recovery), so the cap grows with the team.
  const maxTicks = o.maxTicks ?? (arcade ? ARCADE_MAX_TICKS * (o.teamSize ?? 1) : DEFAULT_MAX_TICKS);
  const stalemateTicks = o.stalemateTicks ?? DEFAULT_STALEMATE_TICKS;
  const { setup, rosterA, rosterB } = buildSetup(o, arcade);
  assertNoTesterFlags(setup.flags); // balance gates never run tester (cheat) matches
  const world = createMatch(setup);
  const s = world.state;
  const teamA = o.aIsTeam0 ? 0 : 1;
  const races = (r: { character: string }[]): string[] => r.map((m) => m.character);
  overrideStandStillFixes(standStillOverride()); // TTE_AI_KNOBS; absent: the shipped values
  overrideSharperFixes(sharperOverride());
  const agentA = makeTeamAgent(o.agentA, races(rosterA), o.raceB, o.aIsTeam0 ? 0 : rosterB.length, o.aiLevel, o.frozenV1 === 'a');
  const agentB = makeTeamAgent(o.agentB, races(rosterB), o.raceA, o.aIsTeam0 ? rosterA.length : 0, o.aiLevel, o.frozenV1 === 'b');
  const pair: [Agent, Agent] = o.aIsTeam0 ? [agentA, agentB] : [agentB, agentA];
  const agents: [Agent, Agent] = o.noTraps === true && arcade ? [withoutTraps(pair[0]), withoutTraps(pair[1])] : pair;

  const projectileAbility = new Int32Array(MAX_ENTITIES);
  const byAbility: Record<string, number> = {};
  const bySide = { a: 0, b: 0 };
  let winnerTeam: number | undefined;
  let endReason: EndReason = 'timeout';
  let hp = [teamHp(world, 0), teamHp(world, 1)];
  let lastChange = 0;
  let ticks = 0;
  const log: SimEvent[] = [];

  for (; ticks < maxTicks; ) {
    // A projectile that hits is freed (and its fields cleared) inside the step, so note what each one is first.
    for (let id = 0; id < MAX_ENTITIES; id++) {
      projectileAbility[id] = s.kind[id] === EntityKind.projectile ? (s.defId[id] ?? 0) : -1;
    }
    const events = step(world, collectCommands(world, agents));
    ticks++;
    o.onTick?.(world, agents, ticks);
    const evented = [0, 0];
    const acc = { byAbility, bySide, evented };
    for (const e of events) {
      if (arcade) log.push(e);
      if (arcade && e.kind === SimEventKind.hitConfirmed) {
        // Arcade names the ability on every hit (melee included), so nothing is approximated for hits.
        const name = e['ability'] === SUPER_DEF ? SUPER_SOURCE : e['ability'] === CHARGE_DEF ? CHARGE_SOURCE : e['ability'] === TRAP_BOMB_DEF ? TRAP_BOMB_SOURCE : e['ability'] === TRAP_SPIKE_DEF ? TRAP_SPIKE_SOURCE : e['ability'] === TRAP_TUSK_DEF ? TRAP_TUSK_SOURCE : e['ability'] === TRAP_MAW_DEF ? TRAP_MAW_SOURCE : (ABILITY_DEFS[e['ability'] ?? -1]?.id ?? 'unknown');
        recordDamage(acc, name, e['amount'] ?? 0, s.team[e['target'] ?? 0] ?? 0, teamA);
      } else if (arcade && e.kind === SimEventKind.damage) {
        continue; // counted through its hitConfirmed
      } else if (e.kind === SimEventKind.damage) {
        const name = ABILITY_DEFS[projectileAbility[e.sourceId] ?? -1]?.id ?? 'unknown';
        recordDamage(acc, name, e['amount'] ?? 0, s.team[e['target'] ?? 0] ?? 0, teamA);
      } else if (e.kind === SimEventKind.matchEnded) {
        winnerTeam = e['winner'];
      }
    }
    const now = [teamHp(world, 0), teamHp(world, 1)];
    for (const t of [0, 1]) {
      const drop = (hp[t] ?? 0) - (now[t] ?? 0) - (evented[t] ?? 0);
      if (drop > 1e-9) {
        byAbility[UNATTRIBUTED] = (byAbility[UNATTRIBUTED] ?? 0) + drop;
        bySide[t === teamA ? 'b' : 'a'] += drop;
      }
    }
    if (now[0] !== hp[0] || now[1] !== hp[1]) lastChange = ticks;
    hp = now;
    if (winnerTeam !== undefined) {
      endReason = 'ko';
      break;
    }
    if (ticks - lastChange >= stalemateTicks) {
      endReason = 'stalemate';
      break;
    }
  }

  const winner = winnerTeam === undefined || winnerTeam < 0 ? 'draw' : winnerTeam === teamA ? 'a' : 'b';
  const damageByAbility = Object.fromEntries(Object.entries(byAbility).map(([k, v]) => [k, r3(v)]));
  return {
    seed: o.seed,
    aIsTeam0: o.aIsTeam0,
    winner,
    endReason,
    ticks,
    damageByAbility,
    damageBySide: { a: r3(bySide.a), b: r3(bySide.b) },
    ...(arcade ? { fun: reduceFunMetrics(log, { ticks, endReason, teamOf: (id) => s.team[id] ?? 0, rangedOf: (id) => RANGED[s.defId[id] ?? 0] === 1 }) } : {}),
  };
}
