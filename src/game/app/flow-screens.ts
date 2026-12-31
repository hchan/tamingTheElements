import {
  DEFAULT_SIM_FLAGS,
  applyMatchResult,
  newGame,
  objectivesMet,
  seedSfc32,
  type MatchSetup as CoreSetup,
  type ReplayFile,
  type SaveV2,
} from '@core/menu-index';
import { el } from '@ui/dom';
import { askConfirm } from '@ui/in-page-dialog';
import { returnRoute } from '@ui/keyboard';
import { defaultScreens, type ScreenTable } from '@ui/router';
import { objectivesScreen } from '@ui/screens/objectives';
import { keyBindingsScreen } from '@ui/screens/key-bindings';
import { gameMasterScreen } from '@ui/screens/game-master';
import { settingsScreen } from '@ui/screens/settings';
import { applySaveChoices } from '@ui/screens/settings-sections';
import { characterDetailsScreen } from '@ui/screens/character-details';
import { avatarCss, garrisonScreen, showTeamNotice } from '@ui/screens/garrison';
import type { Screen } from '@ui/screens/screen';
import { showCrashScreen, showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { requestOpenTesterPanel } from '@ui/tester/install';
import { requestPersistence } from '../platform/storage/idb-save-store';
import { NEW_GAME_SCRIPT } from '../cinematics/chain';
import { withdraw } from '../platform/storage/notices';
import { SAVE_UNREADABLE, type Result } from '../platform/storage/save-store';
import { describeError } from '../platform/storage/export-import';
import { retryLoad } from '../platform/retry-load';
import type { ArenaLaunch, MatchEnd } from '../scenes/launch';
import { destroyGame, type GameHandle } from './game-handle';
import { replayViewerScreen } from './replay-viewer';
import { persist, resultsScreen } from './flow-results';
import { addOwed, type WriteOutcome } from './owed-fights';
import { enemyAgent, toCoreSetup, toOutcome } from './flow-helpers';
import { capGarrison, noteUnkept } from './garrison-cap';
import { dropPendingTourClear } from './tour-clears';
import { FlowState, type FlowCtx, type FlowDeps, type Pending } from './flow-ctx';

export { FlowState };
export type { FlowCtx, FlowDeps };
export { RETRY_SAVE_ID, resultsScreen } from './flow-results';

/** DOM id of the story-mode cinematic mount node. */
export const CINEMATIC_ID = 'cinematic';

/** Not the same as no save: the screens offer Retry instead of an empty roster. */
const LOAD_FAILED = { loadFailed: true } as const;

/** The screen table AppFlow registers with the router. */
export function flowScreens(ctx: FlowCtx): ScreenTable {
  const base = defaultScreens();
  const { navigate, replace } = ctx.deps;
  return {
    ...base,
    newGame: () => newGameScreen(ctx),
    storyMode: () => cinematicScreen(ctx, 'Story', () => {
      // Never a new entry: Back from the page the player lands on would play the story again.
      if (returnRoute('storyMode', 'main') === 'help') window.history.back();
      else replace('main');
    }),
    battleground: () => redirect(replace, 'garrison'),
    // Every fight's results, lost ones too, are on #victory: nothing leads here, so no fight is behind it.
    defeat: () => redirect(replace, 'main'),
    currentObjectives: () => objectivesScreen({ store: ctx.deps.store, navigate }),
    settings: () => settingsScreen(ctx.deps.store),
    ...(import.meta.env.DEV || import.meta.env.MODE === 'test'
      ? { gameMaster: () => gameMasterScreen(ctx.deps.store) }
      : {}),
    keyBindings: () => keyBindingsScreen(ctx.deps.store),
    character: characterDetailsScreen({
      load: () =>
        ctx.deps.store.load().then(
          (r) => (r.ok ? r.value : LOAD_FAILED),
          () => LOAD_FAILED,
        ),
    }),
    garrison: garrisonScreen({
      load: () =>
        ctx.deps.store.load().then(
          (r) => (r.ok ? r.value : LOAD_FAILED),
          () => LOAD_FAILED,
        ),
      testerTeam: () => ctx.session.enabled && ctx.session.options.bigTeam,
      navigate,
      alert: showTeamNotice,
      seed: () => ctx.seed(),
      onMatch: (ui) => {
        ctx.state.pending = { ui, seed: ctx.seed() };
      },
      avatarUrl: avatarCss,
    }),
    loading: () => battleScreen(ctx),
    victory: () => resultsScreen(ctx),
    replay: () =>
      replayViewerScreen({ replays: ctx.deps.replays, forceNoWebgl: ctx.deps.flags.forceNoWebgl, initial: () => ctx.state.watching.pop() }),
  };
}

/** Which game is stored; 0 for none, or one that cannot be read. */
const gameOf = (r: Awaited<ReturnType<FlowCtx['deps']['store']['load']>> | undefined): number =>
  r?.ok && r.value.savedAt !== 0 ? (r.value.createdTime ?? 0) : 0;

/**
 * `#newGame` is an address (typed, bookmarked, Back/Forward), and its new save replaces the old one: ask first whenever
 * there is one to lose. A save nothing has written was never stamped, and is empty: a repaired save can have lost only its
 * stamp. One that cannot be read may still be recoverable.
 */
async function mayReplaceSave(ctx: FlowCtx, left: () => boolean, seen: (game: number) => void): Promise<boolean> {
  const r = await ctx.deps.store.load().catch(() => undefined);
  if (left()) return false;
  seen(gameOf(r));
  if (r?.ok) {
    const { savedAt, chapter, garrison, tourClears } = r.value;
    if (savedAt === 0 && chapter === 0 && garrison.length === 0 && tourClears === 0) return true;
  }
  const yes = await askConfirm('Start a new save?', 'Your save is replaced with a new one. Its progress does not come back.', 'Start new save');
  if (left()) return false; // the address changed, which closes the question: do not pull the player back
  if (!yes) ctx.deps.replace('main'); // in place of the address, so Back does not ask again
  return yes;
}

/** Legacy order: the intro chain plays first and the new save is written when it ends or is skipped. */
function newGameScreen(ctx: FlowCtx): Screen {
  let asked = 0;
  const mayStart = (life: { disposed: boolean }): Promise<boolean> =>
    mayReplaceSave(ctx, () => life.disposed, (game) => { asked = game; });
  return cinematicScreen(ctx, 'New game', (life, node) => {
    const meta = seedSfc32(ctx.deps.now() >>> 0, 'meta');
    const fail = (message: string): void => {
      if (!life.disposed) showErrorScreen(node, 'Could not start a new game', message);
    };
    const crash = (e: unknown): void => {
      if (!life.disposed) showCrashScreen(node, 'Could not start a new game', e);
    };
    const throwaway = ctx.session.usesThrowawaySlot();
    // Another tab may have imported or started a game while the intro played: that one is asked about too.
    ctx.deps.store
      .load()
      .catch(() => undefined)
      .then(async (stored) => {
        const game = gameOf(stored);
        if (game !== 0 && game !== asked && !(await mayStart(life))) return;
        const r = await ctx.deps.store.save(newGame(meta, { now: ctx.deps.now }));
        if (r.ok) {
          applySaveChoices(r.value);
          withdraw(SAVE_UNREADABLE); // the save that could not be read is gone
          ctx.state.owed.drop(throwaway); // and so is the game any unsaved fight belonged to
          if (!throwaway) dropPendingTourClear(); // or any uncounted World Tour win
        }
        if (life.disposed) return;
        if (r.ok) ctx.deps.replace('garrison'); // Back must not run the intro, and write another new save, again
        else fail(describeError(r.error));
      })
      .catch(crash);
  }, mayStart);
}

/** Plays the story chain in a Phaser game that lives only as long as the screen, once `mayStart` allows; `onEnd` runs once. */
function cinematicScreen(
  ctx: FlowCtx,
  heading: string,
  onEnd: (life: { disposed: boolean }, node: HTMLElement) => void,
  mayStart: (life: { disposed: boolean }) => Promise<boolean> = () => Promise.resolve(true),
): Screen {
  let node: HTMLElement | undefined;
  let game: GameHandle | undefined;
  const life = { disposed: false };
  return {
    mount: (container) => {
      const mountNode = el('div');
      node = mountNode;
      mountNode.id = CINEMATIC_ID;
      const h1 = el('h1');
      h1.className = 'srOnly';
      h1.textContent = heading;
      mountNode.append(h1);
      container.append(mountNode);
      if (!detectWebgl(ctx.deps.flags.forceNoWebgl)) {
        showWebglError(mountNode);
        return;
      }
      void mayStart(life)
        .then((go) => (go ? retryLoad(() => import('../boot/phaser-config')) : undefined))
        .then((chunk) => {
          if (!chunk || life.disposed) return;
          const { createGame } = chunk;
          const host = el('div');
          host.id = 'game';
          mountNode.append(host);
          let ended = false;
          if (ctx.deps.flags.failGame) throw new Error('WebGL unsupported (injected)');
          game = createGame(host, false, {
            script: NEW_GAME_SCRIPT,
            onEnd: () => {
              if (ended || life.disposed) return;
              ended = true;
              onEnd(life, mountNode);
            },
          });
        })
        .catch((e: unknown) => {
          if (life.disposed) return;
          showCrashScreen(mountNode, 'The intro could not start', e);
        });
    },
    unmount: () => {
      life.disposed = true;
      destroyGame(game, node);
      game = undefined;
      node = undefined;
    },
  };
}

/** The battle screen owns the Phaser game: mount creates it, unmount destroys it (exit-to-menu). */
function battleScreen(ctx: FlowCtx): Screen {
  let node: HTMLElement | undefined;
  let game: GameHandle | undefined;
  const life = {
    disposed: false,
    isDisposed(): boolean {
      return this.disposed;
    },
  };
  return {
    mount: (container) => {
      const pending = ctx.state.pending;
      if (!pending) {
        ctx.deps.replace('main');
        return;
      }
      const mountNode = el('div');
      node = mountNode;
      mountNode.id = 'battle';
      container.append(mountNode);
      if (!detectWebgl(ctx.deps.flags.forceNoWebgl)) {
        showWebglError(mountNode);
        return;
      }
      mountNode.append(el('h1', 'heading', 'Loading...'));
      const fail = (title: string, message: string, crash?: { cause: unknown }): void => {
        if (life.isDisposed()) return;
        destroyGame(game, undefined);
        game = undefined;
        if (crash) showCrashScreen(mountNode, title, crash.cause);
        else showErrorScreen(mountNode, title, message);
      };
      void startBattle(ctx, pending, mountNode, life, (g) => (game = g), fail);
    },
    unmount: () => {
      life.disposed = true;
      destroyGame(game, node);
      game = undefined;
      node = undefined;
    },
  };
}

/** Loads the save, builds the setup and starts the Phaser game; every failure ends in a visible error screen. */
async function startBattle(
  ctx: FlowCtx,
  pending: Pending,
  mountNode: HTMLElement,
  life: { isDisposed(): boolean },
  setGame: (g: GameHandle) => void,
  fail: (title: string, message: string, crash?: { cause: unknown }) => void,
): Promise<void> {
  const { flags } = ctx.deps;
  try {
    const r: Result<SaveV2> = flags.failLoad
      ? { ok: false, error: { kind: 'storage', message: 'injected load failure' } }
      : await ctx.deps.store.load();
    if (life.isDisposed()) return;
    if (!r.ok) {
      fail('Could not load your save', describeError(r.error));
      return;
    }
    if (flags.failSetup) throw new Error('injected setup failure');
    const session = ctx.session;
    const startSlot = session.usesThrowawaySlot();
    const setup = toCoreSetup(pending.ui, r.value, pending.seed, session.simFlags({ ...DEFAULT_SIM_FLAGS, walkAboveActionBar: true, walkSwapInPlace: true }));
    // Tester mode: nothing is recorded, as the viewer and the verifiers refuse such a replay.
    const { PlaytestRecorder } = await retryLoad(() => import('../replay/playtest-recorder'));
    if (life.isDisposed()) return;
    const recorder = ctx.recording() && !session.enabled ? new PlaytestRecorder(setup) : undefined;
    const enemy = await enemyAgent(setup);
    if (life.isDisposed()) return;
    ctx.state.lastReplay = undefined;
    // Recorded at the knockout, once: leaving in the beat before the results screen must not lose the fight.
    let recorded: Promise<void> | undefined;
    const record = (end: MatchEnd): Promise<void> =>
      (recorded ??= finish(ctx, pending, setup, end, recorder?.finish(), { save: r.value, throwaway: startSlot }));
    const launch: ArenaLaunch = {
      setup,
      enemy,
      ...(recorder ? { recorder } : {}),
      ...(session.enabled ? { tester: { session, openPanel: requestOpenTesterPanel } } : {}),
      onDecided: (end) => {
        void record(end);
      },
      onEnd: (end) => {
        // The player may have left while the save was in flight; the result is stored but not navigated to.
        // Takes over the #loading entry: Back from the results returns to where the fight was started, not through it to the menu.
        void record(end).then(() => { if (!life.isDisposed()) ctx.deps.replace('victory'); });
      },
    };
    const { createGame } = await retryLoad(() => import('../boot/phaser-config'));
    if (life.isDisposed()) return;
    const host = el('div');
    host.id = 'game';
    mountNode.replaceChildren(host);
    // Phaser can throw (WebGL missing an extension, context creation refused) after detectWebgl passed.
    if (flags.failGame) throw new Error('WebGL unsupported (injected)');
    setGame(createGame(host, launch));
  } catch (e) {
    fail('The battle could not start', '', { cause: e });
  }
}

async function finish(ctx: FlowCtx, pending: Pending, setup: CoreSetup, end: MatchEnd, replay: ReplayFile | undefined, atStart: { save: SaveV2; throwaway: boolean }): Promise<void> {
  if (replay) {
    ctx.state.lastReplay = replay;
    void ctx.deps.replays.add(replay).catch((e: unknown) => { console.warn('replay save failed', e); });
  }
  const throwaway = ctx.session.usesThrowawaySlot();
  try {
    // A read that fails now must not cost the fight: it is shown from the save it started with, and owed like a failed write.
    const loaded = await ctx.deps.store.load().catch((e: unknown): Result<SaveV2> => ({
      ok: false,
      error: { kind: 'storage', message: e instanceof Error ? e.message : String(e) },
    }));
    const base = loaded.ok ? loaded.value : atStart.save;
    if (!loaded.ok) ctx.state.saveError = describeError(loaded.error);
    // Reseeded on every call, so a retry gives the same XP and capture ids.
    const own = (base: SaveV2) => {
      const now = ctx.deps.now();
      // Results rules need stamped garrison entries; older saves may lack the timestamps.
      const current = {
        ...base,
        garrison: base.garrison.map((g) => ({
          ...g,
          createdTime: g.createdTime ?? now,
          lastModifiedTime: g.lastModifiedTime ?? now,
        })),
      };
      const applied = applyMatchResult(current, setup, toOutcome(pending.ui, current, end), seedSfc32(pending.seed, 'results'), { now: ctx.deps.now });
      return noteUnkept(capGarrison(current.garrison.length, applied), pending.ui.opponents, end.capturedIndices);
    };
    // A fight that did not save is still owed: this one is added on top of it, so playing on does not drop it. One a
    // Retry has in hand is left to it, or it would be saved twice.
    const batch = ctx.state.owed.waiting(throwaway);
    // Never added to another game: a new save or an import, here or in another tab, may have taken this one's place.
    // Tester mode switched during the fight reads another slot on purpose: that one is compared with itself.
    const began = atStart.throwaway === throwaway ? atStart.save : base;
    const sameGame = (latest: SaveV2): boolean =>
      latest.createdTime === began.createdTime &&
      pending.ui.heroes.every((h) => !began.garrison.some((g) => g.id === h.id) || latest.garrison.some((g) => g.id === h.id));
    const found = { otherSave: false };
    const apply = (latest: SaveV2): ReturnType<typeof own> => {
      const owed = addOwed(batch, latest);
      found.otherSave ||= !sameGame(latest);
      if (!found.otherSave) return own(owed);
      const { winner } = toOutcome(pending.ui, latest, end);
      return { save: owed, report: { winner, victory: winner === 0, xp: null, captured: [], gameCompleted: false } };
    };
    let result = apply(base);
    const show = (): void => {
      ctx.state.report = result.report;
      ctx.state.writtenTo = undefined;
      ctx.state.otherSave = found.otherSave;
      ctx.state.objectivesChapter =
        !found.otherSave && result.report.victory && objectivesMet(result.save) ? result.save.chapter : undefined;
    };
    show();
    ctx.state.opponentName = pending.ui.opponents[0]?.characterName;
    ctx.state.matchSeed = setup.seed;
    ctx.state.pending = undefined;
    // Added again to the save as stored when it is written: another tab may have finished a fight since the read above.
    // Nothing is written over a save that could not be read.
    // Nothing is written over another game.
    const write: Promise<WriteOutcome> = found.otherSave
      ? Promise.resolve('otherGame')
      : (loaded.ok ? persist(ctx, result.save, (latest) => (result = apply(latest)).save) : Promise.resolve(false)).then(
          (ok) => (ok ? 'saved' : 'failed'),
        );
    const outcome = await ctx.state.owed.carry(batch, write);
    const saved = outcome === 'saved';
    show();
    if (saved && !found.otherSave) ctx.state.writtenTo = throwaway ? 'throwaway' : 'real';
    if (outcome === 'failed') ctx.state.owed.add({ throwaway, fits: sameGame, add: (latest) => own(latest).save });
    if (saved && (result.report.captured.length > 0 || result.report.xp?.leveledUp === true)) void requestPersistence();
  } catch (e) {
    // Without a result there is nothing to show: report and go back rather than leaving the arena frozen.
    ctx.state.report = undefined;
    ctx.state.opponentName = undefined;
    console.warn('match result failed', e);
    ctx.state.saveError = 'Could not apply the match result.';
  }
}

function redirect(navigate: (route: string) => void, route: string): Screen {
  return {
    mount: () => {
      navigate(route);
    },
    unmount: () => undefined,
  };
}

