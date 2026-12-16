import { SIZE_ONE, boxOfSlug, sizeDamagePm, sizeLifePm, sizeOfSlug, sizeSpeedPm } from '../data/size';
import { ARENA_HEIGHT, ARENA_WIDTH, CHARACTER_HEIGHT, CHARACTER_WIDTH, GARRISON_MAX_SIZE } from '../data/chapters';
import type { ChapterNumber } from '../data/chapters';
import { CHARACTERS, getCharacter, isLegacyCharacter } from '../data/characters';
import { ARCADE_P1_START_X, ARCADE_P2_START_X, ARCADE_START_Y, arcadePlayfield } from '../data/arcade';
import { GEMS_ON } from '../data/gems';
import type { CharacterId } from '../data/ids';
import type { SimFlags } from '../flags';
import { flagBits } from '../flags';
import { createStreams, saveStreams } from '../rng/streams';
import { abilitiesFor, combatantStats } from '../rules/progression';
import type { Side } from '../rules/progression';
import { allocEntity } from './alloc';
import { ABILITY_SLOTS, ASSIST_E, AssistE, EntityFlag, EntityKind, TEAM_STRIDE, TeamField, World as W } from './state';
import { CAPTURE_GRANTED_BIT } from './systems/capture';
import { startRestTimer } from './systems/rest';
import { arcadeLifePm, arcadeRaceNumbers } from './arcade-numbers';
import { CLASSIC_BAR_ARENA, createWorld, DEFAULT_ARENA, type SimWorld } from './world';

/** One team's members in garrison order; the first is the active character, the rest start benched. */
export type Roster = readonly {
  readonly character: CharacterId;
  readonly xp: number;
  /** Start life in per-mille of max life (default 1000, clamped to 1..1000); max life and the rest cap stay full. */
  readonly lifePm?: number;
  /** Assist variant (0 alpha, 1 beta, 2 gamma), validated against the hero's variant count by the replay validator. Written into the assist block at spawn (flag yAssist, Arcade only); nothing reads it during a tick yet. */
  readonly assist?: 0 | 1 | 2;
}[];

export interface MatchSetup {
  /** Recorded for the replay header; the caller checks it against SIM_VERSION. */
  readonly simVersion: number;
  readonly seed: number;
  readonly flags: SimFlags;
  readonly chapter: ChapterNumber;
  readonly difficulty: number;
  /** Team 0, the player side (health/damage/heal divided by difficulty, Capture after chapter 1). */
  readonly p1: Roster;
  /** Team 1, the enemy side. */
  readonly p2: Roster;
}

/**
 * Start positions: legacy `setStartPosition` is window-relative; mapped to the fixed 1280x720
 * arena as vertically centred, player on the left (x=160) and enemy on the right (mirrored).
 * Benched members share their team's start position. Arcade uses ARCADE_P1_START_X / ARCADE_P2_START_X (the same spots
 * on the 1280 span centred in its wider arena, `src/core/data/arcade.ts`).
 */
export const START_Y = (ARENA_HEIGHT - CHARACTER_HEIGHT) / 2;
export const P1_START_X = 160;
export const P2_START_X = ARENA_WIDTH - 160 - CHARACTER_WIDTH;
const CLASSIC_START_X = [P1_START_X, P2_START_X] as const;
const ARCADE_START_X = [ARCADE_P1_START_X, ARCADE_P2_START_X] as const;

const EAST = 0;
const WEST = 4;

function spawnTeam(world: SimWorld, team: number, roster: Roster, setup: MatchSetup): void {
  if (roster.length > GARRISON_MAX_SIZE) throw new RangeError(`roster too large: ${String(roster.length)}`);
  const s = world.state;
  const side: Side = team === 0 ? 'player' : 'enemy';
  roster.forEach((member, i) => {
    const def = getCharacter(member.character);
    if (!setup.flags.rulesetArcade && !isLegacyCharacter(member.character)) throw new RangeError(`"${member.character}" is not a Classic hero`);
    if (abilitiesFor(def, setup.chapter, side).length > ABILITY_SLOTS) throw new RangeError('too many abilities');
    const stats = combatantStats(def, member.xp, side, setup.difficulty);
    const id = allocEntity(s);
    if (id < 0) throw new RangeError('entity capacity exceeded');
    const x = (setup.flags.rulesetArcade ? ARCADE_START_X : CLASSIC_START_X)[team] ?? 0;
    // Dark assist block (flag yAssist, Arcade only): the variant is written once here; nothing reads it during a tick yet.
    if (s.assist.length > 0) s.assist[id * ASSIST_E + AssistE.variant] = member.assist ?? 0;
    s.kind[id] = EntityKind.character;
    s.defId[id] = CHARACTERS.indexOf(def);
    s.team[id] = team;
    s.owner[id] = id;
    s.dir[id] = team === 0 ? EAST : WEST;
    s.flags[id] = EntityFlag.alive | (i === 0 ? 0 : EntityFlag.benched);
    s.x[id] = x;
    s.px[id] = x;
    const y = setup.flags.rulesetArcade ? ARCADE_START_Y : START_Y;
    s.y[id] = y;
    s.py[id] = y;
    // Giants (data/size.ts) are Arcade only: a bigger box on the same centre, more life and damage, less speed.
    const size = setup.flags.rulesetArcade ? sizeOfSlug(def.id) : SIZE_ONE;
    const [w, h] = setup.flags.rulesetArcade ? boxOfSlug(def.id) : [CHARACTER_WIDTH, CHARACTER_HEIGHT];
    s.w[id] = w;
    s.h[id] = h;
    if (w !== CHARACTER_WIDTH || h !== CHARACTER_HEIGHT) {
      s.x[id] = x - (w - CHARACTER_WIDTH) / 2;
      s.px[id] = s.x[id] ?? 0;
      s.y[id] = y - (h - CHARACTER_HEIGHT) / 2;
      s.py[id] = s.y[id] ?? 0;
    }
    // Arcade life (FUN-DESIGN 2.13): the race's hpPm of the Classic value, floored. Classic keeps it as it is.
    const lifeBase = setup.flags.rulesetArcade ? Math.floor((stats.maxHealth * arcadeLifePm(arcadeRaceNumbers(def.id)[0], roster.length, def.id)) / 1000) : stats.maxHealth;
    const maxHp = size === SIZE_ONE ? lifeBase : Math.floor((lifeBase * sizeLifePm(size)) / 1000);
    const lifePm = member.lifePm === undefined ? 1000 : Math.min(1000, Math.max(0, member.lifePm));
    // Full start life keeps maxHp as is (it can be fractional); a smaller share floors, at least 1.
    s.hp[id] = lifePm === 1000 ? maxHp : Math.max(1, Math.floor((maxHp * lifePm) / 1000));
    s.maxHp[id] = maxHp;
    s.restCap[id] = maxHp;
    s.dmgMult[id] = size === SIZE_ONE ? stats.damageMultiplier : (stats.damageMultiplier * sizeDamagePm(size)) / 1000;
    s.healMult[id] = stats.healMultiplier;
    const speed = size === SIZE_ONE ? def.speed : (def.speed * sizeSpeedPm(size)) / 1000;
    s.speed[id] = speed;
    s.baseSpeed[id] = speed;
    // Legacy benches the extra members at scene start (benchHelper), which starts their rest timers.
    if (i !== 0) startRestTimer(s, id, 0);
  });
  s.teams[team * TEAM_STRIDE + TeamField.activeSlot] = 0;
}

/** Builds the tick-0 world for a match: p1 entities first, then p2, ids in roster order. */
export function createMatch(setup: MatchSetup, gems = GEMS_ON): SimWorld {
  const arcade = setup.flags.rulesetArcade;
  const world = createWorld(setup.seed, arcade ? arcadePlayfield() : setup.flags.walkAboveActionBar ? CLASSIC_BAR_ARENA : DEFAULT_ARENA, arcade, gems, setup.flags.withWeather, setup.flags.yAssist);
  const s = world.state;
  s.world[W.flags] = flagBits(setup.flags) | (setup.chapter > 1 || setup.flags.testerCapture ? CAPTURE_GRANTED_BIT : 0);
  s.rng.set(saveStreams(createStreams(setup.seed)));
  spawnTeam(world, 0, setup.p1, setup);
  spawnTeam(world, 1, setup.p2, setup);
  return world;
}
