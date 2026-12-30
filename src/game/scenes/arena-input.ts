import type Phaser from 'phaser';
import { benchRows, flagsFromBits, World, type ArenaCheat, type RenderView, type SimWorld } from '@core/index';
import { Announcer, MATCH_START, MATCH_START_ONLINE, announcerOptionsFor, createLiveRegion, withHistory } from '../a11y/announcer';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { ActionBarView } from '../hud/action-bar-view';
import { createSeatLabels, type SeatLabels } from '../hud/action-bar-pad';
import { ASSIST_OWNER_KEY, type AssistOwner } from '../hud/assist-owner';
import { labelsFromBindings, shortLabels, type KeyLabels } from '../hud/action-bar';
import { screenBox } from '../hud/screen-box';
import { createPadSettle } from '../platform/input/pad-hand';
import { createLeaveClose } from '../platform/input/pad-leave-close';
import { createPinnedPad, type PadSeats, type PadSnapshot } from '../platform/input/pad-select';
import { KeyboardAgent } from '../input/keyboard-agent';
import { P2_BINDINGS, playerOneForLocalTwo } from '../input/local-two';
import { getBindings, type Bindings } from '../platform/input/bindings';
import { getPadDeadzone } from '../platform/input/pad-bindings';
import { screenCovered } from '../platform/input/screen-cover';
import { SEAT_DEVICE_EVENT, type SeatDevice } from '../platform/battle-window-events';
import { cameByPad, createPlayerOneClaim, keepSeats, notePlayerOneKey, notePlayerOnePad, playerOnePad, playersPads, playerTwoSeats } from '../platform/input/pad-join';
import { followPads, forgetLostPads, lastDevice, padsAtStart, padUsed } from '../platform/input/pad-used';
import { counted } from '../platform/test-hook';
import { readPads } from './arena-faults';
import { pauseKeys, type PauseKeysSeat } from '../app/pause-keys';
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
  /** Once the scene can pause: pauses when a gamepad its players were using went before anything here was listening. */
  readonly checkPads: () => void;
}

/** A button down, or a stick (axes 0 to 3) past the deadzone: the player is using this pad. */
function inUse(pad: PadSnapshot): boolean {
  return pad.buttons.some((b) => b.pressed || (b.value ?? 0) > 0.5) || pad.axes.slice(0, 4).some((a) => Math.abs(a) > getPadDeadzone());
}

/** What this fight's players share: the pad each one holds, and the `Gamepad.index` of each pad they have used. */
interface FightPads {
  readonly seats: PadSeats;
  readonly held: Set<number>;
  /** Those brought into the fight (`padsAtStart`). */
  readonly brought: Set<number>;
}

/** A player's devices: their `n`th pad (`nthPad`), pinned, and the box labels for whichever of pad and keys they used last. */
interface Seat {
  readonly pad: () => PadSnapshot | null;
  /** Pins the seat to its pad without reading it, so it is known which one it is on. */
  readonly sit: () => void;
  /** The pad this seat was taken from on one press only (`createPlayerOneClaim`). */
  readonly displaced: () => number | undefined;
  readonly names: SeatLabels;
  /** Whether the player last played on a pad (before any press: whether they came by one). */
  readonly byPad: () => boolean;
}

/** Tells the controls hint when player `side` changes device. */
function deviceTeller(side: number): (pad: boolean) => void {
  let told: boolean | undefined;
  return (pad) => {
    if (told === pad || typeof window.dispatchEvent !== 'function') return;
    told = pad;
    window.dispatchEvent(new CustomEvent<SeatDevice>(SEAT_DEVICE_EVENT, { detail: { side, pad } }));
  };
}

/** Where a seat's pad is. Back under another `Gamepad.index`, it is as much the player's as before, pressed since or not. */
function followSeat(read: ReturnType<typeof createPinnedPad>, { held, brought }: FightPads): ReturnType<typeof createPinnedPad> {
  let at: number | undefined;
  let id: string | undefined;
  return (pads) => {
    const p = read(pads);
    const to = p?.index;
    if (to === undefined) return p;
    // A pad still plugged in was left for another, not lost. Another model on its number (two pads that swapped) is not it.
    if (at !== undefined && to !== at) {
      const old = pads?.[at];
      if (!old || old.id !== id) for (const mine of [held, brought]) if (mine.has(at)) mine.add(to);
    }
    at = to;
    id = p?.id;
    return p;
  };
}

function createSeat(n: number, fight: FightPads, arcade: boolean, local2: boolean, keyHeld: () => boolean = () => false): Seat {
  const { seats, held } = fight;
  const pin = followSeat(createPinnedPad(n, seats), fight);
  const settle = createPadSettle();
  const unclosed = createLeaveClose();
  // A player alone may take up any pad; two players' seats never move on a button.
  const claim = n === 0 && !local2 ? createPlayerOneClaim(pin) : undefined;
  // Before their first press: a player who worked the menus with a pad (or joined with one), and still holds one, reads pad names.
  const names: SeatLabels = createSeatLabels(arcade, () => (local2 ? cameByPad(n) : padUsed()) && pad() !== null);
  const tell = deviceTeller(n);
  let onPad: boolean | undefined;
  const used = (device: 'pad' | 'keys'): void => {
    onPad = device === 'pad';
    if (device === 'pad') names.usedPad();
    else names.usedKey();
    tell(device === 'pad');
  };
  function pad(): PadSnapshot | null {
    const pads = readPads();
    claim?.(pads);
    const own = unclosed(pads, settle(pads, pin(pads)));
    const p = n === 0 ? playerOnePad(own, keyHeld()) : own;
    const active = p !== null && inUse(p);
    if (n === 0) notePlayerOnePad(active);
    if (p && active) {
      used('pad');
      if (p.index !== undefined) held.add(p.index);
    }
    return p;
  }
  const key = (): void => {
    // A pad given back was a friend's: unplugging it pauses nothing.
    if (n === 0 && notePlayerOneKey()) held.clear();
    used('keys');
  };
  return { pad, sit: () => { pin(readPads()); }, displaced: () => claim?.displaced(), names: { ...names, usedKey: key }, byPad: () => onPad ?? (local2 ? cameByPad(n) : padUsed()) };
}

/**
 * A player's pad coming unplugged pauses the fight (an online match ignores the toggle). Only a pad a seat is on counts: not a
 * spare one, nor one Player 1 has left for another by pressing it twice (one press may be a bump). `check`, when the fight is
 * ready: one already pulled out (versus splash, loading) pauses it at once, and those brought in count before their first press.
 */
function pauseOnPadLoss(ctx: ArenaInputContext, dialog: PauseDialog, { seats, held, brought }: FightPads, players: readonly Seat[]): { check: () => void; remove: () => void } {
  if (typeof window.addEventListener !== 'function') return { check: () => undefined, remove: () => undefined };
  const local2 = ctx.launch.local2 === true;
  const pause = (): void => { if (!dialog.isOpen) ctx.togglePause(); };
  const lost = (e: GamepadEvent): void => {
    const at = e.gamepad.index;
    if (![...seats.values()].some((s) => s.index === at) && !players.some((p) => p.displaced() === at)) return;
    // Alone, a pad brought in but left for the keys is not missed.
    if (held.has(at) || (brought.has(at) && (local2 || lastDevice() === 'pad'))) pause();
  };
  window.addEventListener('gamepaddisconnected', lost);
  return {
    check: () => {
      const pads = padsAtStart(readPads(), local2 ? playersPads : undefined);
      for (const at of pads.here) brought.add(at);
      for (const player of players) player.sit();
      if (pads.lost) pause();
    },
    remove: () => {
      window.removeEventListener('gamepaddisconnected', lost);
      // One lost in this fight was told of here.
      followPads(readPads());
      forgetLostPads();
    },
  };
}

/** Assist (G, right-stick flick) only when the match was built with yAssist (the launcher sets it only while ASSIST_ENABLED). */
const assistOn = ({ arcade, world }: ArenaInputContext): boolean => arcade && flagsFromBits(world.state.world[World.flags] ?? 0).yAssist;

/** Tells the HUD which team is the live player's, so their assist chip names the keys their agent reads; returns the remover. */
function nameAssistKeys({ scene, side }: ArenaInputContext, keyboard: KeyboardAgent): () => void {
  const owner: AssistOwner = { team: side ?? 0, bindings: () => keyboard.currentBindings() };
  scene.registry.set(ASSIST_OWNER_KEY, owner);
  return () => { scene.registry.remove(ASSIST_OWNER_KEY); };
}

interface PlayerPause {
  readonly one: () => void;
  readonly two: () => void;
}

/** Both pads are read in one frame: Start on both is one pause (or one resume), not a toggle and its undoing. */
function sharedPause(toggle: () => void): PlayerPause {
  let done = false;
  return {
    one: () => {
      done = true;
      queueMicrotask(() => { done = false; });
      toggle();
    },
    two: () => { if (!done) toggle(); },
  };
}

/** Player 1's keyboard and pad; pause, mute and cheats route through the context. */
function createPlayerOne(ctx: ArenaInputContext, seat: Seat, dialog: PauseDialog, pause: PlayerPause): KeyboardAgent {
  const { launch, view, arcade } = ctx;
  return new KeyboardAgent({
    capturable: () => true,
    bindings: launch.local2 ? playerOneForLocalTwo(getBindings()) : getBindings(),
    gamepad: seat.pad,
    onKeyUse: () => { seat.names.usedKey(); },
    dialogOpen: () => dialog.isOpen,
    covered: screenCovered, // an online match goes on stepping under "The graphics stopped."
    // Legacy Shift-Q / X / C cheats exist only in tester mode (docs/TESTER-MODE.md).
    cheatsEnabled: launch.tester !== undefined,
    arcade,
    assist: assistOn(ctx),
    tabRun: true, // bare Tab on the page or canvas is Run (Player 1 only; docs/ACCESSIBILITY.md)
    // A swap sent on a tick where the game clock stood still (hit-stop, KO slow motion) is sent again on the next one.
    clock: () => view.actionBar(ctx.side ?? 0)?.tick ?? 0,
    onSwap: (swaps) => { ctx.swapNotice()?.noteSwap(swaps); },
    onAction: (bits) => { ctx.swapNotice()?.noteAction(bits); },
    onEffect: (e) => {
      if (e === 'pause') pause.one();
      else if (e === 'mute') ctx.audio()?.audio.handleInputEffect({ kind: 'toggleMute' });
      else ctx.cheat(CHEAT_KEYS[e]);
    },
  });
}

function createPause(ctx: ArenaInputContext, seats: readonly PauseKeysSeat[]): PauseDialog {
  const { launch } = ctx;
  const tester = launch.tester;
  return createPauseDialog({
    keys: () => pauseKeys(ctx.view, seats, padUsed(), assistOn(ctx)),
    onResume: () => { ctx.togglePause(); },
    // A shared online match cannot be paused by one side: no Escape pause, no button.
    ...(ctx.online ? {} : { onPause: () => { ctx.togglePause(); } }),
    ...(launch.onRestart ? { onRestart: launch.onRestart } : {}),
    ...(launch.onConcede ? { onConcede: launch.onConcede } : {}),
    ...(launch.local2 ? { twoPlayers: true } : {}),
    ...(launch.quitNote === undefined ? {} : { quitNote: launch.quitNote }),
    ...(tester ? { onTester: tester.openPanel } : {}),
  });
}

/**
 * Player 2: its own keys and the second pad. Its pad's Start pauses too; the keyboard shortcuts (pause, mute) and the cheats
 * stay Player 1's. A refused press gets Player 2's own line.
 */
function createSecondPlayer(ctx: ArenaInputContext, seat: Seat, dialog: PauseDialog, pause: PlayerPause): KeyboardAgent {
  const { view, arcade } = ctx;
  return new KeyboardAgent({
    capturable: () => true,
    bindings: P2_BINDINGS,
    gamepad: seat.pad,
    onKeyUse: () => { seat.names.usedKey(); },
    dialogOpen: () => dialog.isOpen,
    keyEffects: false,
    onEffect: (e) => { if (e === 'pause') pause.two(); },
    cheatsEnabled: false,
    arcade,
    // As Player 1: a swap sent on a tick where the game clock stood still is sent again on the next one.
    clock: () => view.actionBar(1)?.tick ?? 0,
    onSwap: (swaps) => { ctx.swapNotice()?.noteSwap(swaps, 1); },
    onAction: (bits) => { ctx.swapNotice()?.noteAction(bits, false, 1); },
  });
}

function createActionBar(ctx: ArenaInputContext, keyboard: KeyboardAgent, seat: Seat): ActionBarView {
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
    () => seat.names.labels(labels),
    true,
    arcade ? () => screenBox(scene) : undefined,
    false,
  );
}

function createActionBar2(ctx: ArenaInputContext, seat: Seat): ActionBarView {
  const { scene, view, arcade } = ctx;
  const p2Labels = shortLabels(labelsFromBindings(P2_BINDINGS));
  return new ActionBarView(scene, view, () => undefined, 1, () => seat.names.labels(() => p2Labels), true, arcade ? () => screenBox(scene) : undefined, true);
}

/** Live (not replay) play: Player 1's keyboard and pad, Player 2 in local two-player, the action bars, pause dialog and announcer. */
export function mountArenaInput(ctx: ArenaInputContext): ArenaInput {
  const { launch, world, cleanups } = ctx;
  const local2 = launch.local2 === true;
  // Two players keep their pads through Rematch and Restart, and a friend who joined by pad keeps it whatever the order.
  const seats = playerTwoSeats();
  if (local2) keepSeats(seats);
  else seats.clear();
  const pads: FightPads = { seats, held: new Set<number>(), brought: new Set<number>() };
  // Filled in below, once the players exist; read when the dialog opens.
  const playing: PauseKeysSeat[] = [];
  const pauseDialog = createPause(ctx, playing);
  const one = createSeat(0, pads, ctx.arcade, local2, () => keyboard.holdsKey());
  const two = createSeat(1, pads, ctx.arcade, local2);
  const pause = sharedPause(ctx.togglePause);
  const keyboard = createPlayerOne(ctx, one, pauseDialog, pause);
  const tester = launch.tester;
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
  const padLoss = pauseOnPadLoss(ctx, pauseDialog, pads, local2 ? [one, two] : [one]);
  cleanups.push(() => { padLoss.remove(); pauseDialog.destroy(); live.destroy(); });
  announcer.say(ctx.online ? MATCH_START_ONLINE : MATCH_START);
  let second: KeyboardAgent | undefined;
  if (launch.local2) {
    second = createSecondPlayer(ctx, two, pauseDialog, pause);
    cleanups.push(second.attach(counted(window)));
  }
  playing.push({ team: ctx.side ?? 0, bindings: () => keyboard.currentBindings(), byPad: one.byPad });
  if (second) playing.push({ team: 1, bindings: () => P2_BINDINGS, byPad: two.byPad });
  const actionBar = createActionBar(ctx, keyboard, one);
  const actionBar2 = second ? createActionBar2(ctx, two) : undefined;
  if (assistOn(ctx)) cleanups.push(nameAssistKeys(ctx, keyboard));
  cleanups.push(keyboard.attach(counted(window)));
  return { keyboard, second, actionBar, actionBar2, pauseDialog, announcer, checkPads: padLoss.check };
}
