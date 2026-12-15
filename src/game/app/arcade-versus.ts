import { el, navigateHash } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { installTabWrap } from '@ui/tab-wrap';
import { arcadePickView, arcadeResultsView, raceLabel } from '@ui/screens/arcade-versus';
import { ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import type { Screen } from '@ui/screens/screen';
import { screenBackdrop } from '@ui/screens/screen-backdrop';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { applyBackdrop } from '../platform/splash-art';
import { getUiFlags, type UiFlags } from '../platform/flags';
import { boardMenuOption } from './board-menu-option';
import { routeForStart } from './board-route';
import { launchBoard } from './board-open';
import { keysHint } from './arcade-keys-hint';
import { afterArenaCreate, firstRunHint, firstRunPickArgs } from './first-run-hint';
import { inVisualOrder, isMeleeRace, touchButtons, watchTouch } from './touch-controls';
import { getRecordSetting } from '../platform/record-setting';
import { createReplayStore, type ReplayStore } from '../platform/storage/replay-store';
import { requestOpenTesterPanel } from '@ui/tester/install';
import { getCharacter, type CharacterId } from '@core/index';
import { tester } from '../platform/tester/session';
import type { ArenaLaunch } from '../scenes/launch';
import { ARCADE_AI_LEVELS, ARCADE_RACES, DEFAULT_PICK, arcadeRacesFor, VOID_BOSS, flagFallbackWarnings, isCompletePick, parsePick, partner2For, partnerFor, type ArcadePick } from './arcade-pick';
import type { ArcadeHero, ArcadeResult } from './arcade-setup';
import { downloadReplay } from './download';
import { destroyGame, type GameHandle } from './game-handle';
import { seedForStage } from './tour-match';
import { wireMatchEndMontage, wireVsMontage } from './vs-montage-wire';
import { dailyResultRow } from '@ui/screens/daily-result-row';
import { dailyPick, todayUtc } from './daily-pick';
import { dailyChallenge } from './daily-challenge';
import { saveDailyResult } from './daily-best-line';
import { survivalAdvance, survivalAiLevel, survivalFoes, survivalShareLine, type SurvivalRun } from './survival-run';
import { recordSurvivalWins } from '../platform/survival-best';
import { canJoinIn, joinedPick, mountJoinIn } from './join-in-screen';

/**
 * The `#arcade` route (FUN-DESIGN WP 11), loaded as its own chunk: picker -> battle -> results, all inside this one screen,
 * so the story flow (`flow.ts`) and its routes stay untouched. It reads the save only to check the opt-in and has no save
 * store at all, so it cannot write progress, objectives or the garrison.
 */
export interface ArcadeVersusDeps {
  readonly flags: UiFlags;
  readonly now: () => number;
  readonly navigate: (route: string) => void;
  readonly replays: Pick<ReplayStore, 'add'>;
  /** Where the Daily Challenge best result is kept (default: the browser store). */
  readonly dailyStore?: Parameters<typeof saveDailyResult>[2];
  /** Where the best Survival streak is kept (default: the browser store). */
  readonly survivalStore?: Parameters<typeof recordSurvivalWins>[1];
}

const LEVEL_LABELS: Readonly<Record<ArcadePick['level'], string>> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const LOCAL_HEADINGS: Readonly<Record<ArcadeResult['outcome'], string>> = { win: 'Player 1 wins!', lose: 'Player 2 wins!', draw: 'Draw' };
const OUTCOME_HEADINGS: Readonly<Record<ArcadeResult['outcome'], string>> = { win: 'Victory!', lose: 'Defeat', draw: 'Draw' };

/** The last pick, kept for Rematch and the next visit in this tab (memory only, never stored). */
let lastPick: ArcadePick = DEFAULT_PICK;
/** Dev and test builds only: `?foe=eternal-void` is allowed. */
const DEV_BUILD = import.meta.env.DEV || import.meta.env.MODE === 'test';
/** `?hero=` / `?foe=` (dev and test builds) start the real Versus fight once per page load, on the hero's own stage. */
let flagStarted = false;

/** "Sindarosa (fire) 45% left, Pax (earth) knocked out": one team's heroes at the end of a 2v2 or 3v3 match. */
const team = (heroes: readonly ArcadeHero[], t: number): string =>
  heroes.filter((h) => h.team === t).map((h) => `${raceLabel(h.race)} ${h.pct ? `${String(h.pct)}% left` : 'knocked out'}`).join(', ');

/**
 * The heroes the match-end beat shows. Against the AI the player's own hero is large on every outcome (the foe sits beside it,
 * smaller; equal on a draw). In a local match the winner is large, so the headline ("Player 2 wins!") matches the portrait.
 */
const heroesOf = (r: ArcadeResult): { winner: { id: CharacterId; name: string }; opponent: { id: CharacterId; name: string } } => {
  const mine = { id: r.pick.player, name: raceLabel(r.pick.player) };
  const theirs = { id: r.pick.enemy, name: raceLabel(r.pick.enemy) };
  return r.pick.local && r.outcome === 'lose' ? { winner: theirs, opponent: mine } : { winner: mine, opponent: theirs };
};

/** The picker's current selection, derived from the last pick (partners fall back to defaults). */
function pickCurrent(p: ArcadePick): Parameters<typeof arcadePickView>[0]['current'] {
  return {
    ...p,
    mode: p.local ? 'local' : 'ai',
    stage: p.stage ?? '',
    size: p.partner2 ? '3' : p.partner ? '2' : '1',
    partner: partnerFor(p.player, p.partner),
    partner2: partner2For(p.player, partnerFor(p.player, p.partner), p.partner2),
    enemyPartner: partnerFor(p.enemy, p.enemyBench?.[0]),
    enemyPartner2: partner2For(p.enemy, partnerFor(p.enemy, p.enemyBench?.[0]), p.enemyBench?.[1]),
  };
}

/** The one-line result summary for a local or AI match, solo or team. */
function resultSummary(r: ArcadeResult): string {
  return (r.pick.local
    ? r.heroes
      ? `P1: ${team(r.heroes, 0)}. P2: ${team(r.heroes, 1)}. `
      : `Player 1 (${raceLabel(r.pick.player)}) against Player 2 (${raceLabel(r.pick.enemy)}). `
    : r.heroes
    ? `Your team: ${team(r.heroes, 0)}. AI (${LEVEL_LABELS[r.pick.level]}): ${team(r.heroes, 1)}. `
    : `${raceLabel(r.pick.player)} against the AI's ${raceLabel(r.pick.enemy)}, AI ${LEVEL_LABELS[r.pick.level]}.`).trim();
}

/** Render-only result art (lazy chunks, each gated inside its own module): victory still, KO fallback, KO still, KO collapse. */
function loadResultFx(root: HTMLElement, r: ArcadeResult): void {
  // Roster24 victory still for the winner (render only; lazy chunk, gated inside fx/victory-still).
  if (r.outcome === 'win' || (r.pick.local && r.outcome !== 'draw')) {
    const hero = heroesOf(r).winner.id;
    void import('../fx/victory-still').then((m) => { m.showVictoryStill(root, hero, true, window.location.search, import.meta.env.DEV || import.meta.env.MODE === 'test', import.meta.env.BASE_URL); }, () => undefined);
  }
  // Roster24 heroes with no KO art: the loser's card slumps and greys (render only, gated inside fx/ko-fallback).
  if (r.outcome === 'win' || r.outcome === 'lose') {
    const win = r.outcome === 'win';
    const loser = win ? r.pick.enemy : r.pick.player;
    const side = !win && !r.pick.local ? 'main' : 'side';
    void import('../fx/ko-fallback').then((m) => { m.showKoFallback(root, loser, side, true, window.location.search, import.meta.env.DEV || import.meta.env.MODE === 'test'); }, () => undefined);
    // KO still for the loser (the 14 approved heroes, see fx/ko-still.ts; lazy chunk, gated inside fx/ko-still).
    void import('../fx/ko-still').then((m) => { m.showKoStill(root, loser, side, true, window.location.search, import.meta.env.DEV || import.meta.env.MODE === 'test', import.meta.env.BASE_URL); }, () => undefined);
    // Procedural flame/dust collapse for Fiara and Cyclonius (render only; lazy chunk, gated inside fx/ko-collapse).
    void import('../fx/ko-collapse').then((m) => { m.showKoCollapse(root, loser, side, true, window.location.search, import.meta.env.DEV || import.meta.env.MODE === 'test', import.meta.env.BASE_URL); }, () => undefined);
  }
}

/** The picker view, wired to the last pick; `onStart` receives the raw form values. */
function pickScreenView(onStart: (v: Parameters<typeof isCompletePick>[0]) => void, onDaily: () => void, onSurvival: (v: Parameters<typeof isCompletePick>[0]) => void): HTMLElement {
  return arcadePickView({
    races: arcadeRacesFor(window.location.search),
    levels: ARCADE_AI_LEVELS.map((value) => ({ value, label: LEVEL_LABELS[value] })),
    current: pickCurrent(lastPick),
    onStart,
    onDaily,
    onSurvival,
    boardOption: boardMenuOption(getUiFlags(window.location.search), 'versus'),
  });
}

/** The match-end view: headline, summary, hero portraits and the Rematch / Change / Download actions. */
function resultsScreenView(r: ArcadeResult, onRematch: () => void, onChange: () => void): HTMLElement {
  const replay = r.replay;
  return arcadeResultsView({
    heading: r.pick.local ? LOCAL_HEADINGS[r.outcome] : OUTCOME_HEADINGS[r.outcome],
    summary: resultSummary(r),
    ...heroesOf(r),
    ...(r.pick.local && r.outcome !== 'draw' ? { player: r.outcome === 'win' ? (1 as const) : (2 as const) } : {}),
    tone: r.outcome === 'draw' ? 'draw' : r.outcome === 'win' || r.pick.local ? 'win' : 'loss',
    stats: r.rounds ? [`Rounds ${String(r.rounds[0])}-${String(r.rounds[1])}`] : [],
    onRematch,
    onChange,
    ...(replay ? { onDownload: () => downloadReplay(replay) } : {}),
  });
}

/** The arena launch for one battle (tester bridge included when the tester is on). */
function battleLaunch(
  arcadeLaunch: typeof import('./arcade-setup').arcadeLaunch,
  deps: ArcadeVersusDeps,
  pick: ArcadePick,
  matchSeed: number,
  buttons: ReturnType<typeof touchButtons>,
  hooks: { readonly onRestart: () => void; readonly onResult: (r: ArcadeResult) => void },
): ArenaLaunch {
  const base: ArenaLaunch = arcadeLaunch(pick, matchSeed, {
    onView: (v) => { watchTouch(buttons, v); },
    cheats: tester.enabled,
    cc: deps.flags.cc,
    aiConcede: pick.local !== true,
    record: deps.flags.record || getRecordSetting(),
    replays: deps.replays,
    onRestart: hooks.onRestart,
    onResult: hooks.onResult,
  });
  // Tester mode: the Arena registers its cheat bridge, so the panel's Arcade toggles work in this battle.
  return tester.enabled ? { ...base, tester: { session: tester, openPanel: requestOpenTesterPanel } } : base;
}

/** First-run hint and touch buttons on top of a freshly created battle host. */
function appendBattleExtras(host: HTMLElement, game: GameHandle, pick: ArcadePick, buttons: ReturnType<typeof touchButtons>): void {
  const hint = firstRunPickArgs(pick.player, pick.partner, pick.partner2);
  const firstRun = firstRunHint(undefined, undefined, afterArenaCreate(game), hint.snag, hint.snagSlot, hint.hasPartner, hint.names);
  if (firstRun) host.append(firstRun);
  host.append(...inVisualOrder(buttons));
}

/** The pick for a `?hero=` / `?foe=` start (dev and test builds), with fallback warnings. */
function flagPick(hero: string | null, foe: string | null): ArcadePick {
  for (const w of flagFallbackWarnings(hero, foe, DEV_BUILD)) console.warn(w);
  const player = hero ?? DEFAULT_PICK.player;
  const stage = ARCADE_RACES.includes(player as CharacterId) ? getCharacter(player as CharacterId).element : '';
  const pick = parsePick({ player, enemy: foe ?? DEFAULT_PICK.enemy, level: DEFAULT_PICK.level, stage });
  return DEV_BUILD && foe === VOID_BOSS ? { ...pick, enemy: VOID_BOSS } : pick;
}

/** Escape leaves for the main menu (the route's backHash is null because the battle lives here too); a select keeps it. */
function escapeToMenu(e: KeyboardEvent, navigate: (route: string) => void): void {
  if (e.key === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLSelectElement)) {
    e.preventDefault();
    navigate('main');
  }
}

function blockActionRepeat(e: KeyboardEvent): void {
  if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
}

interface BattleHooks {
  readonly onRestart: () => void;
  readonly onResult: (r: ArcadeResult) => void;
  /** The game exists (so a later throw can still destroy it). */
  readonly onGame: (g: GameHandle) => void;
  /** Mount the join-in prompt (only called when the pick allows it and this is not itself a join-in restart). */
  readonly onHost: (host: HTMLElement, matchSeed: number) => void;
  /** Daily Challenge only: the arena seed for the day. Not a join-in seed, so no join-in prompt is mounted. */
  readonly dailySeed?: number;
  /** Survival round: no join-in prompt (the run is solo against the foe line-up). */
  readonly survival?: boolean;
}

/** Create the arena for one battle inside `battle` (host, keys hint, join-in, first-run hint, touch buttons). */
function buildBattle(
  arcadeLaunch: typeof import('./arcade-setup').arcadeLaunch,
  createGame: typeof import('../boot/phaser-config').createGame,
  deps: ArcadeVersusDeps,
  battle: HTMLElement,
  pick: ArcadePick,
  seed: number | undefined,
  hooks: BattleHooks,
): void {
  // Inside the chain so a throwing clock reaches the error screen.
  const matchSeed = seed ?? hooks.dailySeed ?? (pick.stage ? seedForStage(deps.flags.seed ?? deps.now() >>> 0, pick.stage) : deps.flags.seed ?? deps.now() >>> 0);
  const buttons = touchButtons(pick.partner2 ? 3 : pick.partner ? 2 : 1, [pick.player, pick.partner, pick.partner2].filter((x) => x !== undefined).map(isMeleeRace));
  const launch = battleLaunch(arcadeLaunch, deps, pick, matchSeed, buttons, hooks);
  const host = el('div');
  host.id = 'game';
  battle.replaceChildren(host);
  const game = createGame(host, launch);
  hooks.onGame(game);
  if (pick.local) host.append(keysHint());
  if (canJoinIn(pick) && seed === undefined && hooks.dailySeed === undefined && !hooks.survival) hooks.onHost(host, matchSeed);
  appendBattleExtras(host, game, pick, buttons);
}

/** Copies the share line (rejects when the browser has no clipboard). */
const copyText = (text: string): Promise<void> => Promise.resolve().then(() => navigator.clipboard.writeText(text));

/** Daily Challenge: sets today's UTC pick as the last pick and returns the date (the match then runs on the day's seed). */
function beginDaily(deps: ArcadeVersusDeps): string {
  const date = todayUtc(deps.now());
  lastPick = dailyPick(date);
  return date;
}

/** One Daily Challenge run: the arena seed for the day's stage, and the best line once the result is saved. */
function dailyRun(deps: ArcadeVersusDeps, date: string, pick: ArcadePick): { seed: number; line: (r: ArcadeResult) => string | undefined } {
  const startedMs = deps.now();
  return {
    seed: seedForStage(dailyChallenge(date).seed, pick.stage ?? ''),
    line: (r) => saveDailyResult(date, { won: r.outcome === 'win', timeSec: Math.max(0, (deps.now() - startedMs) / 1000) }, deps.dailyStore),
  };
}

/** One Survival run: the foe line-up (indices into the races) for the player's hero, fixed by the run seed. */
interface SurvivalCtx {
  readonly player: CharacterId;
  readonly stage: ArcadePick['stage'];
  readonly races: readonly CharacterId[];
  readonly foes: readonly number[];
  readonly run: SurvivalRun;
}
const SURVIVAL_LINEUP = 200;

/** Round `ctx.run.round` as a 1v1 against the AI: that round's foe at that round's AI level. */
function survivalPick(ctx: SurvivalCtx): ArcadePick {
  const foe = ctx.races[ctx.foes[(ctx.run.round - 1) % ctx.foes.length] as number] as CharacterId;
  return { player: ctx.player, enemy: foe, level: survivalAiLevel(ctx.run.round), ...(ctx.stage ? { stage: ctx.stage } : {}), ...(ctx.run.lifePm === undefined ? {} : { lifePm: ctx.run.lifePm }) };
}

/** A battle that could not start: drop the half-made game and show the error screen. */
function battleFailed(battle: HTMLElement, game: GameHandle | undefined, e: unknown): void {
  if (game) destroyGame(game, undefined);
  showErrorScreen(battle, 'The battle could not start', e instanceof Error ? e.message : String(e));
}

/** Survival run for the picked hero, or undefined when that hero is not on offer. */
function beginSurvival(deps: ArcadeVersusDeps, picked: ArcadePick): SurvivalCtx | undefined {
  const races = arcadeRacesFor(window.location.search);
  if (!races.includes(picked.player)) return undefined;
  const foes = survivalFoes(deps.flags.seed ?? deps.now() >>> 0, races.map((_, i) => i), races.indexOf(picked.player), SURVIVAL_LINEUP);
  return { player: picked.player, stage: picked.stage, races, foes, run: { round: 1, wins: 0, over: false } };
}

/** After a Survival round: the next round on a win, else the finished run's share line (the best streak is stored). */
function survivalStep(deps: ArcadeVersusDeps, ctx: SurvivalCtx, r: ArcadeResult): { next?: SurvivalCtx; line: string } {
  const run = survivalAdvance(ctx.run, r.outcome === 'win', r.lifePm);
  if (!run.over) return { next: { ...ctx, run }, line: '' };
  recordSurvivalWins(run.wins, deps.survivalStore);
  return { line: survivalShareLine(run.wins) };
}

/** Escape returns to the menu and Tab wraps inside `getView()`; returns the remover. */
function listenEscapeAndTab(navigate: ArcadeVersusDeps['navigate'], getView: () => HTMLElement | null, extra?: (e: KeyboardEvent) => void): () => void {
  const onKey = (e: KeyboardEvent): void => {
    escapeToMenu(e, navigate);
    extra?.(e);
  };
  document.addEventListener('keydown', onKey);
  const offTab = installTabWrap(getView);
  return () => {
    document.removeEventListener('keydown', onKey);
    offTab();
  };
}

/** Fill `battle` with the Loading heading (returns the montage cancel function), or the WebGL error (false) when the browser has no WebGL. */
function showLoadingOrWebglError(battle: HTMLElement, deps: ArcadeVersusDeps, pick: ArcadePick): (() => void) | false {
  const stage = pick.stage;
  if (!detectWebgl(deps.flags.forceNoWebgl)) {
    showWebglError(battle);
    return false;
  }
  const heading = el('h1', 'heading', 'Loading...');
  // A chosen stage wears its arena-intro art; Random keeps the rotating loading splash.
  if (stage) void applyBackdrop(heading, 'intro', stage);
  else screenBackdrop(heading, 'loading');
  battle.append(heading);
  focusHeading(battle);
  return wireVsMontage(heading, pick.player, pick.enemy, { flags: deps.flags, stage: stage ?? '' });
}

/** The match builder (`arcade-setup`, WP-arcade-tag-view) is its own chunk, loaded with Phaser. */
async function loadBattleModules(): Promise<{
  arcadeLaunch: typeof import('./arcade-setup').arcadeLaunch;
  createGame: typeof import('../boot/phaser-config').createGame;
}> {
  const { arcadeLaunch } = await import('./arcade-setup');
  const { createGame } = await import('../boot/phaser-config');
  return { arcadeLaunch, createGame };
}

export function arcadeVersusScreen(deps: ArcadeVersusDeps): Screen {
  let container: HTMLElement | undefined;
  let view: HTMLElement | undefined;
  let game: GameHandle | undefined;
  /** Bumped on every view change, so a late Phaser import or match end from an old battle is ignored. */
  let epoch = 0;
  let offKeys: (() => void) | undefined;
  let offJoin: (() => void) | undefined;
  let offMontage: (() => void) | undefined;

  const show = (next: HTMLElement): void => {
    epoch++;
    offKeys?.();
    offKeys = undefined;
    offJoin?.();
    offJoin = undefined;
    offMontage?.();
    offMontage = undefined;
    // Phaser removes its canvas a frame later; destroyGame drops the old battle node once it has.
    if (game) destroyGame(game, view);
    else view?.remove();
    game = undefined;
    view = next;
    container?.append(next);
    focusHeading(next);
  };

  const listenEscape = (extra?: (e: KeyboardEvent) => void): void => {
    offKeys = listenEscapeAndTab(deps.navigate, () => view ?? null, extra);
  };

  const showPick = (): void => {
    show(pickScreenView((v) => {
      const route = routeForStart(v as { readonly board?: boolean }, deps.flags);
      if (!isCompletePick(v)) return;
      lastPick = parsePick(v);
      if (route === 'board') startBoard(); else startBattle();
    }, () => { startBattle(undefined, beginDaily(deps)); }, (v) => { startBattle(undefined, undefined, beginSurvival(deps, parsePick(v))); }));
    listenEscape();
  };

  /** Join-in: a second player picks a hero and the match restarts (on `matchSeed` when given) with them on the AI's side. */
  const joinIn = (parent: HTMLElement, mine: number, base: ArcadePick, matchSeed?: number): (() => void) =>
    mountJoinIn(parent, ARCADE_RACES, raceLabel, (hero) => {
      if (epoch !== mine) return;
      lastPick = joinedPick(base, hero);
      startBattle(matchSeed);
    });

  /** `again` is the Rematch action: a Survival loss starts a new run (round 1), else the same fight. */
  const showResults = (r: ArcadeResult, dailyLine?: string, again?: () => void): void => {
    show(resultsScreenView(r, again ?? (() => { startBattle(); }), showPick));
    if (view && dailyLine !== undefined) {
      // Above the buttons, so the share line and Copy result stay inside a 720p screen.
      const row = dailyResultRow(dailyLine, copyText);
      const actions = view.querySelector('.matchEndActions');
      if (actions) actions.before(row); else view.append(row);
    }
    if (view) loadResultFx(view, r);
    const word = view?.querySelector<HTMLElement>('.matchEndWord');
    if (word) offMontage = wireMatchEndMontage(word, r.outcome === 'draw' ? 'draw' : r.outcome === 'win' || r.pick.local ? 'win' : 'lose', r.outcome === 'draw' ? undefined : heroesOf(r).winner.id, { flags: deps.flags });
    // Join-in from the results: a second player presses J (not in a solo Survival run: `again` is set only for it), picks a hero, and the rematch starts with them on the AI's side.
    if (view && !again && canJoinIn(r.pick)) offJoin = joinIn(view, epoch, r.pick);
    // The primary action takes focus (not the heading), and a held Enter or Space must not auto-repeat into Rematch.
    view?.querySelector<HTMLElement>(`#${ARCADE_REMATCH_ID}`)?.focus({ preventScroll: true });
    listenEscape(blockActionRepeat);
  };

  /** Board toggle on: the Board scene replaces the fight; leaving goes through the same teardown as a battle. */
  function startBoard(): void {
    const battle = el('div');
    battle.id = 'battle';
    show(battle);
    listenEscape(); // show() dropped the picker's keys; Escape on the Board returns to the menu
    const mine = epoch;
    launchBoard(battle, deps.flags.seed ?? deps.now() >>> 0, { forceNoWebgl: deps.flags.forceNoWebgl, current: () => epoch === mine, onGame: (g) => { game = g; } });
  }

  /** `seed` is set only by join-in: the match restarts on the same seed with the human on the AI's side. `daily` is a UTC date for a Daily Challenge. */
  function startBattle(seed?: number, daily?: string, survival?: SurvivalCtx): void {
    const battle = el('div');
    battle.id = 'battle';
    show(battle);
    const mine = epoch;
    const off = showLoadingOrWebglError(battle, deps, lastPick);
    if (off === false) return;
    offMontage = off;
    if (survival) lastPick = survivalPick(survival);
    const pick = lastPick;
    const run = daily === undefined ? undefined : dailyRun(deps, daily, pick);
    loadBattleModules()
      .then(({ arcadeLaunch, createGame }) => {
        if (epoch !== mine) return;
        buildBattle(arcadeLaunch, createGame, deps, battle, pick, seed, {
          onRestart: () => { if (epoch === mine) startBattle(undefined, daily, survival); },
          onResult: (r) => {
            const step = epoch === mine && survival ? survivalStep(deps, survival, r) : undefined;
            if (step?.next) startBattle(undefined, undefined, step.next); else if (epoch === mine) showResults(r, step ? step.line : run?.line(r), survival ? () => { startBattle(undefined, undefined, beginSurvival(deps, { ...lastPick, player: survival.player })); } : undefined);
          },
          onGame: (g) => { game = g; }, onHost: (host, matchSeed) => { offJoin = joinIn(host, mine, pick, matchSeed); },
          ...(run ? { dailySeed: run.seed } : {}),
          survival: survival !== undefined,
        });
      })
      .catch((e: unknown) => {
        if (epoch !== mine) return;
        battleFailed(battle, game, e);
        game = undefined;
      });
  }

  let flagMount = false;

  return {
    mount: (c) => {
      container = c;
      if (!flagStarted && (deps.flags.hero !== null || deps.flags.foe !== null)) {
        flagStarted = true;
        flagMount = true;
        lastPick = flagPick(deps.flags.hero, deps.flags.foe);
        startBattle();
        return;
      }
      showPick();
    },
    unmount: () => {
      // A flag-started mount torn down before its game exists (the router mounts twice at boot) must not use up the one-shot.
      if (flagMount && !game) flagStarted = false;
      flagMount = false;
      epoch++;
      offMontage?.();
      offMontage = undefined;
      offKeys?.();
      offKeys = undefined;
      offJoin?.();
      offJoin = undefined;
      destroyGame(game, view);
      game = undefined;
      view = undefined;
      container = undefined;
    },
  };
}

/** The route's one live instance (`main.ts` loads this chunk on first use and calls these two). */
let active: Screen | undefined;

/** The page's flags, clock, hash navigation and the local replay store (its own instance; it opens IndexedDB lazily). */
function browserDeps(): ArcadeVersusDeps {
  return {
    flags: getUiFlags(window.location.search),
    now: () => Date.now(),
    navigate: navigateHash,
    replays: createReplayStore(() => Date.now()),
  };
}

export function mountArcade(container: HTMLElement, deps: ArcadeVersusDeps = browserDeps()): void {
  active?.unmount();
  active = arcadeVersusScreen(deps);
  active.mount(container);
}

export function unmountArcade(): void {
  active?.unmount();
  active = undefined;
}
