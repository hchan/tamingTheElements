import {
  DEFAULT_SIM_FLAGS,
  applyMatchResult,
  newGame,
  objectivesMet,
  seedSfc32,
  type MatchReport,
  type MatchSetup as CoreSetup,
  type ReplayFile,
  type SaveV2,
} from '@core/menu-index';
import { el } from '@ui/dom';
import { defaultScreens, type ScreenTable } from '@ui/router';
import { objectivesScreen } from '@ui/screens/objectives';
import { keyBindingsScreen } from '@ui/screens/key-bindings';
import { gameMasterScreen } from '@ui/screens/game-master';
import { settingsScreen } from '@ui/screens/settings';
import { characterDetailsScreen } from '@ui/screens/character-details';
import { avatarCss, garrisonScreen } from '@ui/screens/garrison';
import type { MatchSetup as UiSetup } from '@ui/screens/garrison-model';
import type { Screen } from '@ui/screens/screen';
import { WIN_QUOTE_CLASS } from '@ui/screens/results';
import { winQuote } from '@ui/screens/win-quotes';
import { showErrorScreen, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import type { UiFlags } from '../platform/flags';
import type { TesterSession } from '../platform/tester/session';
import { requestOpenTesterPanel } from '@ui/tester/install';
import type { ReplayStore } from '../platform/storage/replay-store';
import { requestPersistence } from '../platform/storage/idb-save-store';
import { NEW_GAME_SCRIPT } from '../cinematics/chain';
import type { Result, SaveStore } from '../platform/storage/save-store';
import { describeError } from '../platform/storage/export-import';
import type { ArenaLaunch, MatchEnd } from '../scenes/launch';
import { replayButtons } from './results-replay';
import { destroyGame, type GameHandle } from './game-handle';
import { replayViewerScreen } from './replay-viewer';
import { enemyAgent, toCoreSetup, toOutcome } from './flow-helpers';

/** DOM id of the "Retry saving" button on the results screen. */
export const RETRY_SAVE_ID = 'retrySave';

/** DOM id of the story-mode cinematic mount node. */
export const CINEMATIC_ID = 'cinematic';

export interface FlowDeps {
  readonly store: SaveStore;
  readonly flags: UiFlags;
  readonly now: () => number;
  readonly navigate: (route: string) => void;
  /** Local replay store; only written to when recording is on. */
  readonly replays: ReplayStore;
  /** Tester-mode session; defaults to the app-wide one (off until the cheat code is entered). */
  readonly tester?: TesterSession;
}

interface Pending {
  readonly ui: UiSetup;
  readonly seed: number;
}

/** Mutable flow state shared by the screen builders (one per AppFlow). */
export class FlowState {
  pending: Pending | undefined;
  report: MatchReport | undefined;
  /** Display name of the opponent lead (keys of OPPONENT_QUOTES), for the victory quote. */
  opponentName: string | undefined;
  lastReplay: ReplayFile | undefined;
  /** Filled by the results screen's "Watch replay"; the viewer pops it once on mount. */
  readonly watching: ReplayFile[] = [];
  /** A finished match whose save failed; the results screen offers a retry. */
  unsaved: SaveV2 | undefined;
  saveError = '';
  /** Chapter whose objectives the last result met (so the results screen can point at Current Objectives), or undefined. */
  objectivesChapter: number | undefined;
  failedOnce = false;
}

/** What the screen builders need from AppFlow. */
export interface FlowCtx {
  readonly deps: FlowDeps;
  readonly state: FlowState;
  readonly session: TesterSession;
  seed(): number;
  recording(): boolean;
}

/** The screen table AppFlow registers with the router. */
export function flowScreens(ctx: FlowCtx): ScreenTable {
  const base = defaultScreens();
  const { navigate } = ctx.deps;
  return {
    ...base,
    newGame: () => newGameScreen(ctx),
    storyMode: () => cinematicScreen(ctx, () => {
      navigate('main');
    }),
    battleground: () => redirect(navigate, 'garrison'),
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
      alert: (m) => {
        window.alert(m);
      },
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
export function newGameScreen(ctx: FlowCtx): Screen {
  return cinematicScreen(ctx, (life, node) => {
    const meta = seedSfc32(ctx.deps.now() >>> 0, 'meta');
    const fail = (message: string): void => {
      if (!life.disposed) showErrorScreen(node, 'Could not start a new game', message);
    };
    ctx.deps.store
      .save(newGame(meta, { now: ctx.deps.now }))
      .then((r) => {
        if (life.disposed) return;
        if (r.ok) ctx.deps.navigate('garrison');
        else fail(describeError(r.error));
      })
      .catch((e: unknown) => {
        fail(e instanceof Error ? e.message : String(e));
      });
  });
}

/** Plays the story chain in a Phaser game that lives only as long as the screen; `onEnd` runs once. */
function cinematicScreen(ctx: FlowCtx, onEnd: (life: { disposed: boolean }, node: HTMLElement) => void): Screen {
  let node: HTMLElement | undefined;
  let game: GameHandle | undefined;
  const life = { disposed: false };
  return {
    mount: (container) => {
      const mountNode = el('div');
      node = mountNode;
      mountNode.id = CINEMATIC_ID;
      container.append(mountNode);
      if (!detectWebgl(ctx.deps.flags.forceNoWebgl)) {
        showWebglError(mountNode);
        return;
      }
      void import('../boot/phaser-config')
        .then(({ createGame }) => {
          if (life.disposed) return;
          const host = el('div');
          host.id = 'game';
          mountNode.replaceChildren(host);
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
export function battleScreen(ctx: FlowCtx): Screen {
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
        ctx.deps.navigate('main');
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
    const { PlaytestRecorder } = await import('../replay/playtest-recorder');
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
    const { createGame } = await import('../boot/phaser-config');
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
    const meta = seedSfc32(pending.seed, 'results');
    const now = ctx.deps.now();
    // Results rules need stamped garrison entries; older saves may lack the timestamps.
    const current = {
      ...loaded.value,
      garrison: loaded.value.garrison.map((g) => ({
        ...g,
        createdTime: g.createdTime ?? now,
        lastModifiedTime: g.lastModifiedTime ?? now,
      })),
    };
    const { save, report } = applyMatchResult(
      current,
      setup,
      toOutcome(pending.ui, current, end),
      meta,
      { now: ctx.deps.now },
    );
    ctx.state.report = report;
    ctx.state.opponentName = pending.ui.opponents[0]?.characterName;
    ctx.state.objectivesChapter = report.victory && objectivesMet(save) ? save.chapter : undefined;
    ctx.state.pending = undefined;
    const saved = await persist(ctx, save);
    if (!saved) ctx.state.unsaved = save;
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

/** Writes to the store; false (never a throw) when it failed. */
async function persist(ctx: FlowCtx, save: SaveV2): Promise<boolean> {
  if (ctx.deps.flags.failSave && !ctx.state.failedOnce) {
    ctx.state.failedOnce = true;
    ctx.state.saveError = 'injected save failure';
    return false;
  }
  try {
    const w = await ctx.deps.store.save(save);
    if (!w.ok) ctx.state.saveError = describeError(w.error);
    return w.ok;
  } catch (e) {
    ctx.state.saveError = e instanceof Error ? e.message : String(e);
    return false;
  }
}

export function resultsScreen(ctx: FlowCtx): Screen {
  let node: HTMLElement | undefined;
  return {
    mount: (container) => {
      const r = ctx.state.report;
      const page = el('div', 'menuPage');
      node = page;
      container.append(page);
      if (!r) {
        if (ctx.state.saveError) showErrorScreen(page, 'Match result lost', ctx.state.saveError);
        else ctx.deps.navigate('main');
        return;
      }
      page.append(el('h1', 'heading', r.victory ? 'Victory!' : 'Defeat'));
      appendStatusBlocks(ctx, page);
      appendResultBody(ctx, page, r);
      for (const [label, href] of [
        ['Current Objectives', '#currentObjectives'],
        ['Garrison', '#garrison'],
        ['Main Menu', '#main'],
      ] as const) {
        const a = el('a', 'menuLink', label);
        a.setAttribute('href', href);
        a.style.display = 'block';
        page.append(a);
      }
    },
    unmount: () => {
      node?.remove();
      node = undefined;
    },
  };
}

/** Tester warning plus the unsaved-progress warning with its retry button. */
function appendStatusBlocks(ctx: FlowCtx, page: HTMLElement): void {
  if (ctx.session.enabled) {
    page.append(
      el(
        'p',
        'testerWarn',
        ctx.session.options.keepProgress
          ? 'TESTER MODE: this result was written to your real save.'
          : 'TESTER MODE: this result was written to the throwaway slot, not your real save.',
      ),
    );
  }
  const unsaved = ctx.state.unsaved;
  if (unsaved) {
    const warn = el('div', 'settingsStatus', `Could not save progress: ${ctx.state.saveError}`);
    warn.setAttribute('role', 'alert');
    const retry = el('button', 'menuButton', 'Retry saving');
    retry.type = 'button';
    retry.id = RETRY_SAVE_ID;
    retry.addEventListener('click', () => {
      if (retry.disabled) return;
      retry.disabled = true;
      retry.setAttribute('aria-busy', 'true');
      void persist(ctx, unsaved).then((ok) => {
        if (ok) {
          ctx.state.unsaved = undefined;
          warn.remove();
          retry.remove();
          page.querySelector<HTMLElement>('a.menuLink')?.focus();
        } else {
          warn.textContent = `Could not save progress: ${ctx.state.saveError}`;
          retry.disabled = false;
          retry.removeAttribute('aria-busy');
          retry.focus();
        }
      });
    });
    page.append(warn, retry);
  }
}

/** XP, captures, objectives note and completion line. */
function appendResultBody(ctx: FlowCtx, page: HTMLElement, r: MatchReport): void {
  if (r.xp) {
    const lvl = r.xp.leveledUp ? ` Level up! ${String(r.xp.levelBefore)} to ${String(r.xp.levelAfter)}.` : '';
    page.append(el('p', undefined, `${r.xp.characterName} gained ${String(r.xp.gained)} XP.${lvl}`));
  }
  for (const c of r.captured) page.append(el('p', undefined, `Snagged ${c.characterName}!`));
  if (r.victory && ctx.state.objectivesChapter !== undefined) {
    const note = el(
      'p',
      undefined,
      ctx.state.objectivesChapter === 1
        ? 'Your objectives for this chapter are met. Open Current Objectives to begin chapter 2, where the Snag ability is unlocked!'
        : 'Your objectives for this chapter are met. Open Current Objectives to begin the next chapter.',
    );
    note.id = 'objectivesMet';
    page.append(note);
  }
  if (r.victory) {
    const q = el('p', WIN_QUOTE_CLASS, `“${winQuote(r.xp?.characterName ?? null, r.xp?.after ?? 0, ctx.state.opponentName)}”`);
    page.append(q);
  }
  if (r.gameCompleted) page.append(el('p', undefined, 'You completed the game!'));
  const replay = ctx.state.lastReplay;
  if (replay) page.append(...replayButtons(replay, () => { ctx.state.watching.push(replay); ctx.deps.navigate('replay'); }));
}

function redirect(navigate: (route: string) => void, route: string): Screen {
  return {
    mount: () => {
      navigate(route);
    },
    unmount: () => undefined,
  };
}
