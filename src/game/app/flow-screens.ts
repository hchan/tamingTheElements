import {
  DEFAULT_SIM_FLAGS,
  applyMatchResult,
  newGame,
  objectivesMet,
  seedSfc32,
  type MatchSetup as CoreSetup,
  type SaveV2,
} from '@core/menu-index';
import { el } from '@ui/dom';
import { backTarget } from '@ui/keyboard';
import { defaultScreens, type ScreenTable } from '@ui/router';
import { objectivesScreen } from '@ui/screens/objectives';
import { keyBindingsScreen } from '@ui/screens/key-bindings';
import { gameMasterScreen } from '@ui/screens/game-master';
import { settingsScreen } from '@ui/screens/settings';
import { characterDetailsScreen } from '@ui/screens/character-details';
import { avatarCss, garrisonScreen, showTeamNotice } from '@ui/screens/garrison';
import type { Screen } from '@ui/screens/screen';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { requestOpenTesterPanel } from '@ui/tester/install';
import { requestPersistence } from '../platform/storage/idb-save-store';
import { NEW_GAME_SCRIPT } from '../cinematics/chain';
import type { Result } from '../platform/storage/save-store';
import { describeError } from '../platform/storage/export-import';
import { retryLoad } from '../platform/retry-load';
import type { ArenaLaunch, MatchEnd } from '../scenes/launch';
import { destroyGame, type GameHandle } from './game-handle';
import { replayViewerScreen } from './replay-viewer';
import { persist, resultsScreen } from './flow-results';
import { enemyAgent, toCoreSetup, toOutcome } from './flow-helpers';
import { FlowState, type FlowCtx, type FlowDeps, type Pending } from './flow-ctx';

export { FlowState };
export type { FlowCtx, FlowDeps };
export { RETRY_SAVE_ID, resultsScreen } from './flow-results';

/** DOM id of the story-mode cinematic mount node. */
export const CINEMATIC_ID = 'cinematic';

/** The screen table AppFlow registers with the router. */
export function flowScreens(ctx: FlowCtx): ScreenTable {
  const base = defaultScreens();
  const { navigate, replace } = ctx.deps;
  return {
    ...base,
    newGame: () => newGameScreen(ctx),
    storyMode: () => cinematicScreen(ctx, 'Story', () => {
      navigate(backTarget('storyMode').slice(1));
    }),
    battleground: () => redirect(replace, 'garrison'),
    currentObjectives: () => objectivesScreen({ store: ctx.deps.store, navigate }),
    settings: () => settingsScreen(ctx.deps.store),
    ...(import.meta.env.DEV || import.meta.env.MODE === 'test'
      ? { gameMaster: () => gameMasterScreen(ctx.deps.store) }
      : {}),
    keyBindings: () => keyBindingsScreen(ctx.deps.store),
    character: characterDetailsScreen({
      load: () =>
        ctx.deps.store.load().then(
          (r) => (r.ok ? r.value : null),
          () => null,
        ),
    }),
    garrison: garrisonScreen({
      load: () =>
        ctx.deps.store.load().then(
          (r) => (r.ok ? r.value : null),
          () => null,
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
      replayViewerScreen({ replays: ctx.recording() ? ctx.deps.replays : undefined, forceNoWebgl: ctx.deps.flags.forceNoWebgl, initial: () => ctx.state.watching.pop() }),
  };
}

/** Legacy order: the intro chain plays first and the new save is written when it ends or is skipped. */
function newGameScreen(ctx: FlowCtx): Screen {
  return cinematicScreen(ctx, 'New game', (life, node) => {
    const meta = seedSfc32(ctx.deps.now() >>> 0, 'meta');
    const fail = (message: string): void => {
      if (!life.disposed) showErrorScreen(node, 'Could not start a new game', message);
    };
    ctx.deps.store
      .save(newGame(meta, { now: ctx.deps.now }))
      .then((r) => {
        if (life.disposed) return;
        if (r.ok) ctx.deps.replace('garrison'); // Back must not run the intro, and write another new save, again
        else fail(describeError(r.error));
      })
      .catch((e: unknown) => {
        fail(e instanceof Error ? e.message : String(e));
      });
  });
}

/** Plays the story chain in a Phaser game that lives only as long as the screen; `onEnd` runs once. */
function cinematicScreen(ctx: FlowCtx, heading: string, onEnd: (life: { disposed: boolean }, node: HTMLElement) => void): Screen {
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
      void retryLoad(() => import('../boot/phaser-config'))
        .then(({ createGame }) => {
          if (life.disposed) return;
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
          showErrorScreen(mountNode, 'The intro could not start', e instanceof Error ? e.message : String(e));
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
      const fail = (title: string, message: string): void => {
        if (life.isDisposed()) return;
        destroyGame(game, undefined);
        game = undefined;
        showErrorScreen(mountNode, title, message);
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
  fail: (title: string, message: string) => void,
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
    const setup = toCoreSetup(pending.ui, r.value, pending.seed, session.simFlags({ ...DEFAULT_SIM_FLAGS, walkAboveActionBar: true, walkSwapInPlace: true }));
    // Tester mode: the replay is kept but flagged `cheats` in its header, and verifiers refuse it.
    const { PlaytestRecorder } = await retryLoad(() => import('../replay/playtest-recorder'));
    if (life.isDisposed()) return;
    const recorder = ctx.recording() ? new PlaytestRecorder(setup, session.enabled) : undefined;
    const enemy = await enemyAgent(setup);
    if (life.isDisposed()) return;
    ctx.state.lastReplay = undefined;
    const launch: ArenaLaunch = {
      setup,
      enemy,
      ...(recorder ? { recorder } : {}),
      ...(session.enabled ? { tester: { session, openPanel: requestOpenTesterPanel } } : {}),
      onEnd: (end) => {
        const replay = recorder?.finish();
        if (replay) {
          ctx.state.lastReplay = replay;
          void ctx.deps.replays.add(replay).catch((e: unknown) => { console.warn('replay save failed', e); });
        }
        void finish(ctx, pending, setup, end, () => !life.isDisposed());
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
    fail('The battle could not start', e instanceof Error ? e.message : String(e));
  }
}

async function finish(ctx: FlowCtx, pending: Pending, setup: CoreSetup, end: MatchEnd, screenIsCurrent: () => boolean): Promise<void> {
  ctx.state.unsaved = undefined;
  try {
    const loaded = await ctx.deps.store.load();
    if (!loaded.ok) throw new Error(describeError(loaded.error));
    // Reseeded on every call, so a retry gives the same XP and capture ids.
    const apply = (latest: SaveV2) => {
      const now = ctx.deps.now();
      // Results rules need stamped garrison entries; older saves may lack the timestamps.
      const current = {
        ...latest,
        garrison: latest.garrison.map((g) => ({
          ...g,
          createdTime: g.createdTime ?? now,
          lastModifiedTime: g.lastModifiedTime ?? now,
        })),
      };
      return applyMatchResult(
        current,
        setup,
        toOutcome(pending.ui, current, end),
        seedSfc32(pending.seed, 'results'),
        { now: ctx.deps.now },
      );
    };
    const { save, report } = apply(loaded.value);
    ctx.state.report = report;
    ctx.state.opponentName = pending.ui.opponents[0]?.characterName;
    ctx.state.objectivesChapter = report.victory && objectivesMet(save) ? save.chapter : undefined;
    ctx.state.pending = undefined;
    const saved = await persist(ctx, save);
    if (!saved) ctx.state.unsaved = (latest) => apply(latest).save;
    else if (report.captured.length > 0 || report.xp?.leveledUp === true) void requestPersistence();
  } catch (e) {
    // Without a result there is nothing to show: report and go back rather than leaving the arena frozen.
    ctx.state.report = undefined;
    ctx.state.opponentName = undefined;
    ctx.state.saveError = `Could not apply the match result: ${e instanceof Error ? e.message : String(e)}`;
  }
  // The player may have left while the save was in flight; the result is stored but not navigated to.
  if (screenIsCurrent()) ctx.deps.navigate('victory');
}

function redirect(navigate: (route: string) => void, route: string): Screen {
  return {
    mount: () => {
      navigate(route);
    },
    unmount: () => undefined,
  };
}

