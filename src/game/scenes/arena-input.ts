import type Phaser from 'phaser';
import { benchRows, Cmd, flagsFromBits, World, type ArenaCheat, type RenderView, type SimWorld } from '@core/index';
import { Announcer, MATCH_START, announcerOptionsFor, createLiveRegion, withHistory } from '../a11y/announcer';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { ActionBarView } from '../hud/action-bar-view';
import { labelsFromBindings, shortLabels, type KeyLabels } from '../hud/action-bar';
import { screenBox } from '../hud/screen-box';
import { createPinnedPad } from '../platform/input/pad-select';
import { KeyboardAgent } from '../input/keyboard-agent';
import { P2_BINDINGS, playerOneForLocalTwo } from '../input/local-two';
import { getBindings, type Bindings } from '../platform/input/bindings';
import { counted } from '../platform/test-hook';
import type { SwapFeedback } from './swap-feedback';
import type { ArenaLaunch } from './launch';

/** Legacy cheat keys (key-map CheatAction) to the tester cheats. */
const CHEAT_KEYS = { cheatQ: 'win', cheatX: 'freezeEnemy', cheatC: 'captureWin' } as const satisfies Record<string, ArenaCheat>;

/** What the local input reads from its scene; getters for things created after the scene. */
interface ArenaInputContext {
  readonly scene: Phaser.Scene;
  readonly launch: ArenaLaunch;
  readonly world: SimWorld;
  readonly view: RenderView;
  readonly arcade: boolean;
  /** An online match: no Escape pause, no button (a shared match cannot be paused by one side). */
  readonly online: boolean;
  /** The team the local player controls (LockstepSession.side online; 0 otherwise). Their action bar, clock and bench are this team's. */
  readonly side?: 0 | 1;
  readonly swapNotice: () => SwapFeedback | undefined;
  readonly audio: () => { audio: { handleInputEffect(e: { kind: 'toggleMute' }): void } } | undefined;
  readonly togglePause: () => void;
  readonly cheat: (c: ArenaCheat) => void;
  /** The action bar's clicks (the probe reads them). */
  readonly clicks: number[];
  /** Teardown callbacks, pushed in the order the pieces were mounted. */
  readonly cleanups: (() => void)[];
}

export interface ArenaInput {
  readonly keyboard: KeyboardAgent;
  readonly second: KeyboardAgent | undefined;
  readonly actionBar: ActionBarView;
  readonly actionBar2: ActionBarView | undefined;
  readonly pauseDialog: PauseDialog;
  readonly announcer: Announcer;
}

function padsOrNull(): ReturnType<typeof navigator.getGamepads> | null {
  return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : null;
}

/** Player 1's keyboard and pad; pause, mute and cheats route through the context. */
function createPlayerOne(ctx: ArenaInputContext): KeyboardAgent {
  const { launch, view, arcade } = ctx;
  return new KeyboardAgent({
    capturable: () => true,
    bindings: launch.local2 ? playerOneForLocalTwo(getBindings()) : getBindings(),
    gamepad: ((pin) => () => pin(padsOrNull()))(createPinnedPad(0)),
    // Legacy Shift-Q / X / C cheats exist only in tester mode (docs/TESTER-MODE.md).
    cheatsEnabled: launch.tester !== undefined,
    arcade,
    // Assist (G, right-stick flick) only when the match was built with yAssist (the launcher sets it only while ASSIST_ENABLED).
    assist: arcade && flagsFromBits(ctx.world.state.world[World.flags] ?? 0).yAssist,
    tabRun: true, // bare Tab on the page or canvas is Run (Player 1 only; docs/ACCESSIBILITY.md)
    // A swap sent on a tick where the game clock stood still (hit-stop, KO slow motion) is sent again on the next one.
    clock: () => view.actionBar(ctx.side ?? 0)?.tick ?? 0,
    onSwap: (swaps) => { ctx.swapNotice()?.noteSwap(swaps); },
    onAction: (bits) => { ctx.swapNotice()?.noteAction(bits); },
    onEffect: (e) => {
      if (e === 'pause') ctx.togglePause();
      else if (e === 'mute') ctx.audio()?.audio.handleInputEffect({ kind: 'toggleMute' });
      else ctx.cheat(CHEAT_KEYS[e]);
    },
  });
}

function createPause(ctx: ArenaInputContext): PauseDialog {
  const { launch } = ctx;
  const tester = launch.tester;
  return createPauseDialog({
    onResume: () => { ctx.togglePause(); },
    // A shared online match cannot be paused by one side: no Escape pause, no button.
    ...(ctx.online ? {} : { onPause: () => { ctx.togglePause(); } }),
    ...(launch.onRestart ? { onRestart: launch.onRestart } : {}),
    ...(launch.onConcede ? { onConcede: launch.onConcede } : {}),
    ...(tester ? { onTester: tester.openPanel } : {}),
  });
}

/**
 * Player 2: its own keys and the second pad; pause, mute and cheats stay Player 1's (no onEffect, cheats off). In a match
 * with magic, a refused press gets Player 2's own line.
 */
function createSecondPlayer(ctx: ArenaInputContext): KeyboardAgent {
  const { arcade } = ctx;
  const magic = arcade && flagsFromBits(ctx.world.state.world[World.flags] ?? 0).withMagic;
  return new KeyboardAgent({
    capturable: () => true,
    bindings: P2_BINDINGS,
    gamepad: ((pin) => () => pin(padsOrNull()))(createPinnedPad(1)),
    cheatsEnabled: false,
    arcade,
    ...(magic ? { onSwap: (swaps: number) => { ctx.swapNotice()?.noteSwap(swaps, 1); } } : {}),
    // With magic off Player 2 hears only the full-trap-cap line, as before for everything else.
    onAction: (bits: number) => {
      const told = magic ? bits : bits & Cmd.trap;
      if (told !== 0) ctx.swapNotice()?.noteAction(told, false, 1);
    },
  });
}

function createActionBar(ctx: ArenaInputContext, keyboard: KeyboardAgent): ActionBarView {
  const { scene, view, arcade } = ctx;
  let labelled: { bindings: Bindings; labels: KeyLabels } | undefined;
  const labels = (): KeyLabels => {
    const b = keyboard.currentBindings();
    if (labelled?.bindings !== b) labelled = { bindings: b, labels: labelsFromBindings(b) };
    return labelled.labels;
  };
  return new ActionBarView(
    scene,
    view,
    (cmd) => {
      ctx.clicks.push(cmd);
      keyboard.press(cmd);
    },
    ctx.side ?? 0,
    labels,
    true,
    arcade ? () => screenBox(scene) : undefined,
    false,
  );
}

function createActionBar2(ctx: ArenaInputContext): ActionBarView {
  const { scene, view, arcade } = ctx;
  const p2Labels = shortLabels(labelsFromBindings(P2_BINDINGS));
  return new ActionBarView(scene, view, () => undefined, 1, () => p2Labels, true, arcade ? () => screenBox(scene) : undefined, true);
}

/** Live (not replay) play: Player 1's keyboard and pad, Player 2 in local two-player, the action bars, pause dialog and announcer. */
export function mountArenaInput(ctx: ArenaInputContext): ArenaInput {
  const { launch, world, cleanups } = ctx;
  const keyboard = createPlayerOne(ctx);
  const tester = launch.tester;
  const pauseDialog = createPause(ctx);
  if (tester) {
    cleanups.push(
      tester.session.attachArena({ cheat: (c) => { ctx.cheat(c); }, bench: () => benchRows(world, ctx.side ?? 0), arcade: world.state.arcade.length > 0 }),
    );
  }
  const live = createLiveRegion();
  const devOrTest = import.meta.env.DEV || import.meta.env.MODE === 'test';
  const hook = devOrTest ? window.__TTE__ : undefined; // only installed in dev/test builds
  if (hook) hook.announcerLog = [];
  const announcer = new Announcer(withHistory((text, assertive) => { live.speak(text, assertive); }, hook?.announcerLog), () => performance.now(), announcerOptionsFor(window.location.search, devOrTest));
  cleanups.push(() => { pauseDialog.destroy(); live.destroy(); });
  announcer.say(MATCH_START);
  let second: KeyboardAgent | undefined;
  if (launch.local2) {
    second = createSecondPlayer(ctx);
    cleanups.push(second.attach(counted(window)));
  }
  const actionBar = createActionBar(ctx, keyboard);
  const actionBar2 = second ? createActionBar2(ctx) : undefined;
  cleanups.push(keyboard.attach(counted(window)));
  return { keyboard, second, actionBar, actionBar2, pauseDialog, announcer };
}
