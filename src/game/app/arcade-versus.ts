import { el, navigateHash } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { installTabWrap } from '@ui/tab-wrap';
import { arcadePickView, raceLabel, redrawKeysFold } from '@ui/screens/arcade-versus';
import { redrawBoardLine } from '@ui/screens/board-toggle';
import { followKeys, followStored } from '@ui/screens/follow-save';
import { keepPick, keptPick } from '@ui/screens/kept-pick';
import { ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import type { Screen } from '@ui/screens/screen';
import { screenBackdrop } from '@ui/screens/screen-backdrop';
import { PAUSE_OVERLAY_ID } from '../a11y/pause-dialog';
import { showCrashScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { applyBackdrop } from '../platform/splash-art';
import { retryLoad } from '../platform/retry-load';
import { getUiFlags, type UiFlags } from '../platform/flags';
import { boardHoldsEscape } from './board-keys';
import { boardMenuOption } from './board-menu-option';
import { routeForStart } from './board-route';
import { BOARD_KEY, loadBoardRun } from './board-run';
import { browserTourStorage, heldText } from './tour-store';
import { launchBoard } from './board-open';
import { dropKeysHint, keysHint } from './arcade-keys-hint';
import { afterArenaCreate, firstRunHint, firstRunPickArgs } from './first-run-hint';
import { inVisualOrder, isMeleeRace, touchButtons, watchTouch } from './touch-controls';
import { getRecordSetting } from '../platform/record-setting';
import { keysLostToPlayerTwo, playerOneForLocalTwo } from '../input/local-two';
import { getBindings } from '../platform/input/bindings';
import { createReplayStore, type ReplayStore } from '../platform/storage/replay-store';
import { requestOpenTesterPanel } from '@ui/tester/install';
import { getCharacter, type CharacterId } from '@core/index';
import { tester } from '../platform/tester/session';
import { retirePracticePointer } from '../platform/practice-pointer';
import type { ArenaLaunch } from '../scenes/launch';
import { ARCADE_AI_LEVELS, ARCADE_RACES, DEFAULT_PICK, arcadeRacesFor, HANDICAP_DIFFICULTY, VOID_BOSS, flagFallbackWarnings, isCompletePick, parsePick, partner2For, partnerFor, type ArcadePick } from './arcade-pick';
import type { ArcadeResult } from './arcade-setup';
import { LEVEL_LABELS, heroesOf, loadResultFx, resultsScreenView } from './arcade-results-view';
import { destroyGame, type GameHandle } from './game-handle';
import { seedForStage } from './tour-match';
import { describeByCard, settlePresses } from './settle-presses';
import { wireMatchEndMontage, wireVsMontage } from './vs-montage-wire';
import { canJoinIn, joinedPick, mountJoinIn, type JoinInMount, type JoinInPlace } from './join-in-screen';
import { notePlayerTwoKey, startsOnPad } from '../platform/input/pad-join';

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
}

/** The last pick fought, for Rematch (memory only, never stored). The picker itself keeps its own state (`kept-pick.ts`). */
let lastPick: ArcadePick = DEFAULT_PICK;
/** Dev and test builds only: `?foe=eternal-void` is allowed. */
const DEV_BUILD = import.meta.env.DEV || import.meta.env.MODE === 'test';
/** `?hero=` / `?foe=` (dev and test builds) start the real Versus fight once per page load, on the hero's own stage. */
let flagStarted = false;

/** A picker nobody has changed yet, derived from the last pick (partners fall back to defaults). */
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

/** Player 2's keys on the two-player hero picker (`ui/screens/pick-input.ts`). */
const PLAYER_TWO_PICK_KEYS: ReadonlySet<string> = new Set(['KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyU', 'KeyO', 'KeyP']);

/** Notes that Player 2 is at the keys, so a spare gamepad is not taken for theirs. A key typed into a field is not theirs. */
function notePickKey(e: KeyboardEvent, view: HTMLElement | undefined): void {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !PLAYER_TWO_PICK_KEYS.has(e.code)) return;
  if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
  if (view?.querySelector('.vsCursor2')) notePlayerTwoKey();
}

/** The picker view, as it was last left (else the last pick); `onStart` receives the raw form values. `freshBoard` (a `?seed=`) ignores a saved Board game. */
function pickScreenView(onStart: (v: Parameters<typeof isCompletePick>[0]) => void, freshBoard: boolean): HTMLElement {
  const kept = keptPick('versus');
  const boardNow = (): ReturnType<typeof boardMenuOption> => boardMenuOption(freshBoard ? undefined : loadBoardRun(browserTourStorage()), heldText(browserTourStorage(), BOARD_KEY) !== undefined);
  const board = { ...boardNow() };
  const view = arcadePickView({
    races: arcadeRacesFor(window.location.search),
    levels: ARCADE_AI_LEVELS.map((value) => ({ value, label: LEVEL_LABELS[value] })),
    current: { ...pickCurrent(lastPick), ...kept?.values, ...(kept?.board === true ? { board: true } : {}) },
    ...(kept ? { mine: kept.mine } : {}),
    ...(kept?.assist ? { assist: kept.assist } : {}),
    ...(kept?.soloSize === undefined ? {} : { soloSize: kept.soloSize }),
    onKeep: (p) => { keepPick('versus', p); },
    onStart,
    boardOption: board,
    handicapDifficulty: (h) => (HANDICAP_DIFFICULTY as Readonly<Record<string, number>>)[h] ?? 1,
    p1Bindings: playerOneForLocalTwo(getBindings()),
    p1Lost: keysLostToPlayerTwo(getBindings()),
    p1Live: () => playerOneForLocalTwo(getBindings()),
  });
  // A second tab: the key sheet follows a rebind, the Board line the saved game.
  followKeys(view, () => { redrawKeysFold(view, playerOneForLocalTwo(getBindings()), keysLostToPlayerTwo(getBindings())); });
  followStored(view, [BOARD_KEY], () => { redrawBoardLine(view, board, boardNow()); });
  return view;
}

/** The arena launch for one battle (tester bridge included when the tester is on). */
function battleLaunch(
  arcadeLaunch: typeof import('./arcade-setup').arcadeLaunch,
  deps: ArcadeVersusDeps,
  pick: ArcadePick,
  matchSeed: number,
  buttons: ReturnType<typeof touchButtons>,
  hooks: Pick<BattleHooks, 'onRestart' | 'onResult' | 'onDecided'>,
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
    onDecided: hooks.onDecided,
  });
  // Tester mode: the Arena registers its cheat bridge, so the panel's Arcade toggles work in this battle.
  return tester.enabled ? { ...base, tester: { session: tester, openPanel: requestOpenTesterPanel } } : base;
}

/** First-run hint and touch buttons on top of a freshly created battle host. */
function appendBattleExtras(host: HTMLElement, game: GameHandle, pick: ArcadePick, buttons: ReturnType<typeof touchButtons>): void {
  const hint = firstRunPickArgs(pick.player, pick.partner, pick.partner2);
  // Without keys the card names pad buttons, as Player 1's hint line does.
  const keys = pick.local && !startsOnPad(0) ? playerOneForLocalTwo(getBindings()) : undefined;
  const firstRun = firstRunHint(undefined, undefined, afterArenaCreate(game), hint.snag, hint.snagSlot, hint.hasPartner, hint.names, keys, pick.local === true);
  // Two players: Player 2's bar sits above the action bar, so the card is raised (10-help-first-run.css).
  if (firstRun && pick.local) firstRun.classList.add('firstRunTwo');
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

/**
 * Escape leaves for the main menu (the route's backHash is null because the battle lives here too); a select keeps it, so
 * does a fight with its own pause menu (a Board contest runs while the Board's keys are still installed), and so does a
 * Board with something of its own to drop (it must then see the event, so it is not marked handled). A held key never leaves.
 */
function escapeToMenu(e: KeyboardEvent, navigate: (route: string) => void): void {
  if (e.key === 'Escape' && !e.repeat && !e.defaultPrevented && !(e.target instanceof HTMLSelectElement) && !document.getElementById(PAUSE_OVERLAY_ID) && !boardHoldsEscape()) {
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
  /** At the knockout, before the K.O. banner ends and `onResult` comes. */
  readonly onDecided: () => void;
  /** The game exists (so a later throw can still destroy it). */
  readonly onGame: (g: GameHandle) => void;
  /** Mount the join-in prompt (only called when the pick allows it and this is not itself a join-in restart). */
  readonly onHost: (host: HTMLElement, matchSeed: number) => void;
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
  const matchSeed = seed ?? (pick.stage ? seedForStage(deps.flags.seed ?? deps.now() >>> 0, pick.stage) : deps.flags.seed ?? deps.now() >>> 0);
  const team = pick.partner2 ? 3 : pick.partner ? 2 : 1;
  // The keys this fight reads (arena-input): two players drop Player 2's, and a later rebind does not reach the fight.
  const keys = pick.local ? playerOneForLocalTwo(getBindings()) : getBindings();
  const buttons = touchButtons(team, [pick.player, pick.partner, pick.partner2].filter((x) => x !== undefined).map(isMeleeRace), () => keys);
  const launch = battleLaunch(arcadeLaunch, deps, pick, matchSeed, buttons, hooks);
  const host = el('div');
  host.id = 'game';
  battle.replaceChildren(host);
  const game = createGame(host, launch);
  hooks.onGame(game);
  if (pick.local) host.append(keysHint(undefined, team));
  if (canJoinIn(pick) && seed === undefined) hooks.onHost(host, matchSeed);
  appendBattleExtras(host, game, pick, buttons);
}

/** A battle that could not start: drop the half-made game and show the error screen. */
function battleFailed(battle: HTMLElement, game: GameHandle | undefined, e: unknown): void {
  if (game) destroyGame(game, undefined);
  showCrashScreen(battle, 'The battle could not start', e);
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
  return wireVsMontage(heading, pick.player, pick.enemy, { stage: stage ?? '', local: pick.local === true });
}

/** The match builder (`arcade-setup`, WP-arcade-tag-view) is its own chunk, loaded with Phaser. */
async function loadBattleModules(): Promise<{
  arcadeLaunch: typeof import('./arcade-setup').arcadeLaunch;
  createGame: typeof import('../boot/phaser-config').createGame;
}> {
  const { arcadeLaunch } = await retryLoad(() => import('./arcade-setup'));
  const { createGame } = await retryLoad(() => import('../boot/phaser-config'));
  return { arcadeLaunch, createGame };
}

export function arcadeVersusScreen(deps: ArcadeVersusDeps): Screen {
  let container: HTMLElement | undefined;
  let view: HTMLElement | undefined;
  let game: GameHandle | undefined;
  /** Bumped on every view change, so a late Phaser import or match end from an old battle is ignored. */
  let epoch = 0;
  let offKeys: (() => void) | undefined;
  let offJoin: JoinInMount | undefined;
  let offMontage: (() => void) | undefined;

  /** Stop the montage, key, key-hint and join-in listeners of the view being left. */
  const dropListeners = (): void => {
    dropKeysHint();
    offMontage?.(); offMontage = undefined;
    offKeys?.(); offKeys = undefined;
    offJoin?.(); offJoin = undefined;
  };

  const show = (next: HTMLElement): void => {
    epoch++;
    dropListeners();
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
      // The Board draws its own teams, so it starts with empty slots too.
      const complete = isCompletePick(v);
      if (complete) lastPick = parsePick(v);
      if (routeForStart(v as { readonly board?: boolean }) === 'board') startBoard(v.level);
      else if (complete) startBattle();
    }, deps.flags.seed !== null));
    listenEscape((e) => { notePickKey(e, view); });
  };

  /** Join-in: a second player picks a hero and the match restarts (on `matchSeed` when given) with them on the AI's side. */
  const joinIn = (parent: HTMLElement, mine: number, base: ArcadePick, matchSeed?: number, place?: JoinInPlace): JoinInMount =>
    mountJoinIn(parent, ARCADE_RACES, raceLabel, (hero) => {
      if (epoch !== mine) return;
      lastPick = joinedPick(base, hero);
      // The picker follows: two players, and the hero who joined is that player's own pick.
      const kept = keptPick('versus');
      keepPick('versus', { ...kept, values: { ...kept?.values, mode: 'local', enemy: hero }, mine: [...new Set([...(kept?.mine ?? []), 'enemy'])] });
      startBattle(matchSeed);
    }, place);

  const showResults = (r: ArcadeResult): void => {
    // Someone at this keyboard won a fight: the main menu's pointer for new players is done.
    if (r.outcome === 'win' || (r.pick.local && r.outcome !== 'draw')) retirePracticePointer();
    show(resultsScreenView(r, () => { startBattle(); }, showPick));
    if (view) loadResultFx(view, r);
    const word = view?.querySelector<HTMLElement>('.matchEndWord');
    if (word) offMontage = wireMatchEndMontage(word, r.outcome === 'draw' ? 'draw' : r.outcome === 'win' || r.pick.local ? 'win' : 'lose', r.outcome === 'draw' ? undefined : heroesOf(r).winner.id);
    // Join-in from the results: a second player presses the join key, picks a hero, and the rematch starts with them on the AI's side.
    if (view && canJoinIn(r.pick)) offJoin = joinIn(view, epoch, r.pick, undefined, 'results');
    // The primary action takes focus (not the heading), and a held Enter or Space must not auto-repeat into Rematch.
    const rematch = view?.querySelector<HTMLElement>(`#${ARCADE_REMATCH_ID}`) ?? null;
    settlePresses(rematch); // the card follows the fight by itself: a mashed attack key must not Rematch
    if (view) describeByCard(view, rematch, '.matchEndWord, .matchEndSummary');
    rematch?.focus({ preventScroll: true });
    listenEscape(blockActionRepeat);
  };

  /** Board toggle on: the Board scene replaces the fight; leaving goes through the same teardown as a battle. */
  function startBoard(picked: string | undefined): void {
    const level = ARCADE_AI_LEVELS.find((l) => l === picked);
    const battle = el('div');
    battle.id = 'battle';
    show(battle);
    listenEscape(); // show() dropped the picker's keys; Escape on the Board returns to the menu
    const mine = epoch;
    launchBoard(battle, deps.flags.seed ?? deps.now() >>> 0, { forceNoWebgl: deps.flags.forceNoWebgl, fresh: deps.flags.seed !== null, ...(level ? { level } : {}), current: () => epoch === mine, onGame: (g) => { game = g; } });
  }

  /** `seed` is set only by join-in: the match restarts on the same seed with the human on the AI's side. */
  function startBattle(seed?: number): void {
    const battle = el('div');
    battle.id = 'battle';
    if (lastPick.local) battle.dataset['twoPlayers'] = ''; // ui/pad-nav: the loading screen's Back is both pads'
    show(battle);
    const mine = epoch;
    const off = showLoadingOrWebglError(battle, deps, lastPick);
    if (off === false) return;
    offMontage = off;
    const pick = lastPick;
    loadBattleModules()
      .then(({ arcadeLaunch, createGame }) => {
        if (epoch !== mine) return;
        buildBattle(arcadeLaunch, createGame, deps, battle, pick, seed, {
          onRestart: () => { if (epoch === mine) startBattle(); },
          onResult: (r) => {
            if (epoch === mine) showResults(r);
          },
          onDecided: () => { if (epoch === mine) offJoin?.decided(); },
          onGame: (g) => { game = g; }, onHost: (host, matchSeed) => { offJoin = joinIn(host, mine, pick, matchSeed); },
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
      dropListeners();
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
