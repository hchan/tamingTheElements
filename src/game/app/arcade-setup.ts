import {
  DEFAULT_SIM_FLAGS,
  EntityFlag,
  SIM_VERSION,
  getCharacter,
  type Agent,
  type AgentState,
  type CharacterId,
  type MatchSetup,
  type RenderView,
  type ReplayFile,
  ASSIST_ENABLED,
  MAGIC_ENABLED,
  assistRowFor,
  seedSfc32,
  type Roster,
} from '@core/index';
import { ScriptedAI, rowStep, scriptedProfileFor } from '@core/lazy-index';
import type { ReplayStore } from '../platform/storage/replay-store';
import { mountAimIndicator } from '../fx/aim-view';
import { mountArenaPan } from '../fx/arena-pan';
import { getPrefs } from '../platform/a11y/prefs';
import { mountAiConcede } from './ai-concede';
import { mountBattleSound } from './battle-sound';
import { PlaytestRecorder } from '../replay/playtest-recorder';
import type { ArenaLaunch } from '../scenes/launch';
import { survivalCarryLifePm } from './survival-run';
import { trackFinishers } from './finishers';
import { ARCADE_AI_LEVELS, type AssistVariant, ARCADE_RACES, DEFAULT_PICK, HANDICAP_DIFFICULTY, type ArcadePick } from './arcade-pick';

/**
 * Arcade Versus (FUN-DESIGN WP 11, 2v2 in WP 20), the Phaser-free match builder: the sim setup, the Arcade AI and the
 * launch. Its own lazy chunk (`arcade-setup`), loaded with the battle, so the picker chunk stays small. It is a separate
 * flow from the story (`flow.ts`): no save is read or written here, so no XP, capture, objective or garrison change can
 * come out of an Arcade match. The only thing it may store is the playtest replay (when recording).
 */

/**
 * The AI's second race in 2v2: drawn from the match seed among the races neither side picked (the sim allows mirrors,
 * but two identical bots on one spot trade cancelling shots, see tools/sim/run-match.ts), so a seed replays the same team.
 */
export function enemyPartner(pick: ArcadePick, seed: number): CharacterId {
  const free = ARCADE_RACES.filter((r) => r !== pick.player && r !== pick.partner && r !== pick.partner2 && r !== pick.enemy);
  return free[(seed >>> 0) % free.length] ?? pick.enemy;
}

/**
 * The AI's partners: none in 1v1, `enemyPartner` in 2v2, and in 3v3 (WP-arcade-3v3) a third race drawn from the seed's
 * higher bits among the races still free.
 */
export function enemyPartners(pick: ArcadePick, seed: number): CharacterId[] {
  if (!pick.partner) return [];
  const first = enemyPartner(pick, seed);
  if (!pick.partner2) return [first];
  const free = ARCADE_RACES.filter((r) => r !== pick.player && r !== pick.partner && r !== pick.partner2 && r !== pick.enemy && r !== first);
  return [first, free[((seed >>> 0) >>> 8) % free.length] ?? pick.enemy];
}

/**
 * The assist variant for each hero of both sides (FUN-DESIGN 2.31b): Player 1 uses the picked variant (alpha when none or
 * the hero lacks it); the AI side draws from `seedSfc32(seed, 'assist.pick')` among the variants its hero has, except Easy, which is always alpha.
 */
export function assistPicks(pick: ArcadePick, seed: number, p1: readonly CharacterId[], p2: readonly CharacterId[]): { p1: AssistVariant[]; p2: AssistVariant[] } {
  const ok = (hero: string, v: AssistVariant | undefined): AssistVariant => (v !== undefined && assistRowFor(hero, v) ? v : 0);
  const mine = p1.map((h, i) => ok(h, pick.assist?.[i]));
  if (pick.local === true) return { p1: mine, p2: p2.map(() => 0) };
  const rng = seedSfc32(seed, 'assist.pick');
  const theirs = p2.map((h) => {
    if (pick.level === 'easy') return 0;
    const n = [0, 1, 2].filter((v) => assistRowFor(h, v)).length;
    return n === 0 ? 0 : (rng.nextU32() % n) as AssistVariant;
  });
  return { p1: mine, p2: theirs };
}

/** Arcade on, `difficulty` 1 unless a Versus handicap is picked (`HANDICAP_DIFFICULTY`), chapter 1 (no Capture), 0 XP; 1, 2 or 3 heroes a side. */
export function arcadeSetup(pick: ArcadePick, seed: number, cc = false, assistOn: boolean = ASSIST_ENABLED): MatchSetup {
  const hero = (character: CharacterId): { character: CharacterId; xp: number } => ({ character, xp: 0 });
  const lead = (character: CharacterId): { character: CharacterId; xp: number; lifePm?: number } =>
    pick.lifePm === undefined || pick.lifePm >= 1000 ? hero(character) : { ...hero(character), lifePm: pick.lifePm };
  const p1 = [lead(pick.player), ...[...(pick.partner ? [pick.partner] : []), ...(pick.partner && pick.partner2 ? [pick.partner2] : [])].map(hero)];
  const p2 = [pick.enemy, ...(pick.enemyBench ?? enemyPartners(pick, seed))].map(hero);
  // A team fight only: 1v1 has no partner to call, and local two-player has no assist key for Player 2 (G is its Charge key), so
  // neither gets the flag or an `assist` key and their setups (and replay headers) are byte-identical to the flag-off ones.
  const on = assistOn && pick.local !== true && (p1.length > 1 || p2.length > 1);
  const withAssist = (r: Roster, v: readonly AssistVariant[]): Roster => (on ? r.map((m, i) => ({ ...m, assist: v[i] ?? 0 })) : r);
  const picks = on ? assistPicks(pick, seed, p1.map((m) => m.character), p2.map((m) => m.character)) : { p1: [], p2: [] };
  return {
    simVersion: SIM_VERSION,
    seed: seed >>> 0,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true, ...(cc ? { withCrowdControl: true } : {}), ...(on ? { yAssist: true } : {}) },
    chapter: 1,
    difficulty: HANDICAP_DIFFICULTY[pick.handicap ?? 'even'],
    p1: withAssist(p1, picks.p1),
    p2: withAssist(p2, picks.p2),
  };
}

/**
 * The Arcade AI for team 1 (never the random bot, FUN-DESIGN 2.11): the scripted AI with its Arcade layer at the picked
 * level; it plays Turtle when its element is at a disadvantage, else a personality drawn from the match seed. In 2v2/3v3 each
 * hero has its own scripted AI (its own kit) and the one in play answers; it tags when low (WP-arcade-tag). Like the tools'
 * team bot (`makeTeamAgent`), an idle hero steps onto the opponent's row, since a tag can drop it off every firing line
 * (`rowStep`: round a rock, never into it).
 */
export function arcadeEnemy(pick: ArcadePick, setup: MatchSetup = arcadeSetup(pick, 0)): Agent {
  const level = ARCADE_AI_LEVELS.indexOf(pick.level) as 0 | 1 | 2;
  return teamAgent(setup.p2.map((m) => m.character), pick.player, setup.p1.length, level);
}

/**
 * The same scripted team AI for either side of a finished setup (the online two-context proof, `?ff=netbot`): `side`'s heroes
 * play against the other side's lead. It only produces that side's commands, so on a peer's own copy it never changes a hash.
 */
export function arcadeBot(setup: MatchSetup, side: 0 | 1, level: 0 | 1 | 2 = 1): Agent {
  const mine = side === 0 ? setup.p1 : setup.p2;
  const theirs = side === 0 ? setup.p2 : setup.p1;
  const foe = theirs[0]?.character ?? mine[0]?.character ?? DEFAULT_PICK.player;
  return teamAgent(mine.map((m) => m.character), foe, side === 0 ? 0 : setup.p1.length, level);
}

/** One scripted AI per hero (its own kit); `first` is the entity id of the team's first hero. */
function teamAgent(team: readonly CharacterId[], opponentLead: CharacterId, first: number, level: 0 | 1 | 2): Agent {
  const heroes = team.map((c) => new ScriptedAI(scriptedProfileFor(getCharacter(c), getCharacter(opponentLead)), { id: 'arcade-ai', level }));
  const lead = heroes[0] as Agent;
  if (heroes.length < 2) return lead;
  return {
    id: lead.id,
    observe: (view, tick) => {
      const cmd = (heroes[(view.self?.id ?? first) - first] ?? lead).observe(view, tick);
      return cmd !== 0 ? cmd : rowStep(view);
    },
    save: () => heroes.map((h) => h.save()),
    load: (state) => {
      heroes.forEach((h, i) => {
        h.load(Array.isArray(state) ? ((state as readonly AgentState[])[i] ?? null) : null);
      });
    },
  };
}

type ArcadeOutcome = 'win' | 'lose' | 'draw';

/** One hero at the end of the match (the last round): its team, race, and HP per cent (0 when K.O.). */
export interface ArcadeHero {
  readonly team: number;
  readonly race: CharacterId;
  readonly pct: number;
}

export interface ArcadeResult {
  readonly outcome: ArcadeOutcome;
  readonly pick: ArcadePick;
  /** Round wins of the player and the AI (best of 3); absent if the sim did not report them. */
  readonly rounds?: readonly [number, number];
  /** The recorded replay (recording on and nothing invalidated it). */
  readonly replay?: ReplayFile;
  /** 2v2 and 3v3: every hero's state at the end, in roster order (team 0 first); absent in 1v1. */
  readonly heroes?: readonly ArcadeHero[];
  /** 2v2 and 3v3: the hero of each side in play when the match ended (the winner's survivor, the loser's last one down). */
  readonly finishers?: readonly [CharacterId, CharacterId];
  /** 1v1: the player's remaining life in permille of max life (1..1000) when the match ended; Survival carries it on. */
  readonly lifePm?: number;
  /** Set only when every hero of the losing side is down; absent after time over, giving up or the AI conceding. */
  readonly knockout?: boolean;
  /** Set when the computer conceded (never when a player gave up); the result says so. */
  readonly gaveUp?: boolean;
}

export interface ArcadeLaunchOptions {
  readonly record: boolean;
  /** Only written to when recording; this is the replay store, never the save. */
  readonly replays: Pick<ReplayStore, 'add'>;
  readonly onResult: (r: ArcadeResult) => void;
  /** At the knockout, a beat before `onResult`. */
  readonly onDecided?: () => void;
  /** The pause menu's Restart: start the same fight again. */
  readonly onRestart?: () => void;
  /** Tester mode is on: nothing is recorded, as the viewer and the verifiers refuse such a replay. */
  readonly cheats?: boolean;
  /** Crowd control on (`?ff=cc`, dev and test builds; sim flag withCrowdControl). */
  readonly cc?: boolean;
  /** Called once with the battle's render view (the touch buttons read their ready state from it). */
  readonly onView?: (view: RenderView) => void;
  /** Opt-in (vs-AI only): the AI gives up a hopeless deciding round, reported as a win without a replay. */
  readonly aiConcede?: boolean;
}

const isDown = (c: { readonly flags: number; readonly hp: number }): boolean => (c.flags & EntityFlag.dead) !== 0 || c.hp <= 0;

/** Whether the side that lost has no hero left standing (the last round's state, which the match end keeps). */
function loserKnockedOut(view: RenderView, winner: number): boolean {
  if (winner !== 0 && winner !== 1) return false;
  let down = 0;
  let up = 0;
  view.forEachCharacter((c) => {
    if (c.team === winner) return;
    if (isDown(c)) down++;
    else up++;
  });
  return down > 0 && up === 0;
}

/** Every hero's HP per cent off the render view, in roster (entity id) order. */
export function heroesOf(view: RenderView, setup: MatchSetup): ArcadeHero[] {
  const races = [...setup.p1, ...setup.p2].map((m) => m.character);
  const out: ArcadeHero[] = [];
  view.forEachCharacter((c) => {
    const race = races[c.id];
    if (race) out.push({ team: c.team, race, pct: isDown(c) ? 0 : Math.max(1, Math.ceil((c.hp * 100) / Math.max(1, c.maxHp))) });
  });
  return out;
}

/** The player lead's remaining life at the end, in permille of max life (undefined without a view). */
function leadLifePm(view: RenderView | undefined): number | undefined {
  let pm: number | undefined;
  view?.forEachCharacter((c) => {
    if (c.id === 0) pm = survivalCarryLifePm(c.hp, c.maxHp);
  });
  return pm;
}

/** Launch data for the Arena: keyboard (team 0) against the Arcade AI; the recorder keeps the Arcade flag in its header. */
export function arcadeLaunch(pick: ArcadePick, seed: number, o: ArcadeLaunchOptions): ArenaLaunch {
  const setup = arcadeSetup(pick, seed, o.cc === true);
  const local = pick.local === true;
  const recorder = o.record && o.cheats !== true ? new PlaytestRecorder(setup) : undefined;
  let view: RenderView | undefined;
  let finishers: ReturnType<typeof trackFinishers> | undefined;
  /** 2v2 and 3v3: every hero as they stand now, whichever way the match ends. */
  const team = (): Pick<ArcadeResult, 'heroes' | 'finishers'> => (pick.partner && view ? { heroes: heroesOf(view, setup), ...(finishers ? { finishers: finishers([pick.player, pick.enemy]) } : {}) } : {});
  /** 1v1: the player's life as it stands, for a finished fight and for one the computer gives up; a Survival run carries it on. */
  const life = (): { lifePm?: number } => {
    const lifePm = pick.partner ? undefined : leadLifePm(view);
    return lifePm === undefined ? {} : { lifePm };
  };
  let kept: { readonly replay: ReplayFile | undefined } | undefined;
  /** Stored once, as soon as the fight is decided: `onEnd` waits out the K.O. banner, and a page left or reloaded then never gets it. */
  const keepReplay = (): ReplayFile | undefined => {
    if (!kept) {
      kept = { replay: recorder?.finish() };
      if (kept.replay) void o.replays.add(kept.replay).catch(() => undefined);
    }
    return kept.replay;
  };
  return {
    setup,
    ...(local ? { local2: true } : { enemy: arcadeEnemy(pick, setup) }),
    ...(recorder ? { recorder } : {}),
    // Arcade Versus only: the 8-way aim arrow and the Arcade audio layers (WP-arcade-audio-layers, their own chunk, on
    // the battle's sound as it is now); the view is kept for the team results.
    arcadeView: (arena, v, alpha) => {
      view = v;
      o.onView?.(v);
      if (pick.partner) finishers = trackFinishers((arena as Partial<typeof arena>).events, v, setup);
      mountAimIndicator(arena, v, alpha);
      // The hook's fraction is the Arena's hold-aware `pos` (HoldLerp), so the camera does not sawtooth in hit-stop.
      mountArenaPan(arena, v, alpha, () => getPrefs().reduceMotion, alpha);
      if (o.aiConcede === true && !local) mountAiConcede(arena.events, v, () => { o.onResult({ outcome: 'win', gaveUp: true, pick, ...life(), ...team() }); });
      mountBattleSound(arena, v);
    },
    ...(o.onRestart ? { onRestart: o.onRestart } : {}),
    // Give up: a loss for the player who gives up with no sim winner invented, so no replay is attached (a forfeit is never a recorded win).
    onConcede: (side) => { o.onResult({ outcome: side === 1 ? 'win' : 'lose', pick, ...team() }); },
    onDecided: () => {
      keepReplay();
      o.onDecided?.();
    },
    onEnd: (end) => {
      const replay = keepReplay();
      const outcome: ArcadeOutcome = end.winner === 0 ? 'win' : end.winner === 1 ? 'lose' : 'draw';
      const knockout = view !== undefined && loserKnockedOut(view, end.winner);
      o.onResult({ outcome, pick, ...(knockout ? { knockout } : {}), ...life(), ...(end.rounds ? { rounds: end.rounds } : {}), ...(replay ? { replay } : {}), ...team() });
    },
  };
}
