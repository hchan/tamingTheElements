import { Cmd, type Agent, type AgentState, type Command, type ObservationView } from '@core/index';
import { getPadDeadzone } from '../platform/input/pad-bindings';
import { createAssistFlick, type AssistFlick } from './assist-flick';
import { commandFromPad, padConfigFor, pauseEdge, type PadSnapshot } from './gamepad';
import {
  type Bindings,
  actionForCode,
  assistFromHeld,
  commandFromHeld,
  snagCommand,
  DEFAULT_BINDINGS,
  INITIAL_KEY_STATE,
  type KeyEffect,
  type KeyInput,
  type KeyState,
  reduceKey,
} from './key-map';
import { createPressQueue } from './press-queue';

interface KeyboardAgentOptions {
  /** Whether a capture may be sent this tick (as legacy: capture only when the target is capturable). */
  readonly capturable: (view: ObservationView) => boolean;
  readonly bindings?: Bindings;
  /** Cheat keys (Shift-Q/X/C); defaults to dev builds only. */
  readonly cheatsEnabled?: boolean;
  /** Receives pause/mute and cheat effects; these are app-level and never sim commands. */
  readonly onEffect?: (effect: KeyEffect) => void;
  /** False for Player 2: the keyboard's shortcuts (Shift-P, Ctrl-M) are Player 1's to report, so one press acts once; the pad's Start still pauses. */
  readonly keyEffects?: boolean;
  /** Current gamepad (e.g. `() => firstPad(navigator.getGamepads())`); mapped to the same Commands as the keys. */
  readonly gamepad?: () => PadSnapshot | null;
  /** Called on each fresh press of a key this player has bound (the action bar names the device in use). */
  readonly onKeyUse?: () => void;
  /** True while the pause dialog is up, where the pad's A and B belong to the menu keys. */
  readonly dialogOpen?: () => boolean;
  /** True while a notice covers the screen: nothing is read, and what is held as it goes is no new press. */
  readonly covered?: () => boolean;
  /**
   * Arcade match: the super (X, pad RT), dash (E, RB), guard (Q, LT) weather (R, pad X) and charge (H, pad R3) send their Arcade bits (and run, on the Backquote key or Tab with `tabRun`);
   * Classic never sends them (RB, LT and RT stay the second, third and fourth swap; pad X does nothing).
   */
  readonly arcade?: boolean;
  /**
   * The game clock the sim runs on (the action bar's `tick`). A swap sent on a tick where it did not advance (an Arcade
   * hit-stop or KO slow-motion hold skips the swap system) is sent again on the next tick, for up to `SWAP_RETRY_TICKS`.
   */
  readonly clock?: () => number;
  /** Called once per swap press with its bits, on the observation that sends it (view-only refusal feedback hangs here). */
  readonly onSwap?: (swaps: Command) => void;
  /** Called with the Super, Weather, Charge (and in Arcade elemental, Cleanse, Trap and Run) bits that went from up to down on this observation (view-only refusal feedback). */
  readonly onAction?: (bits: Command) => void;
  /**
   * Arcade, Player 1 in a live match only: a bare Tab (no Shift, Ctrl, Alt or Meta) pressed while focus is on the page or the canvas
   * sends Run and is `preventDefault`-ed. Any other Tab (an overlay or dialog, Shift-Tab) keeps its normal focus move, so there is no
   * keyboard trap (WCAG 2.1.2). Tab is not a binding (it stays reserved); the rebindable Run key is `run`.
   */
  readonly tabRun?: boolean;
  /**
   * Arcade match with the sim flag yAssist (the launcher sets it only while ASSIST_ENABLED): G or a right-stick flick sends Cmd.assist.
   * While a second benched hero can come in, the flick is sent when the stick comes back (see assist-flick), so stick plus Tag is Tag 2.
   * Off (the default): neither does anything, so default play is unchanged.
   */
  readonly assist?: boolean;
}

/** True when a Tab keydown aimed at `t` is the Run key: the window, the document, the body or a canvas (never a control or dialog). */
export function isTabRunTarget(t: EventTarget | null): boolean {
  if (t === null) return true;
  const n = t as { nodeType?: number; tagName?: string };
  if (n.nodeType === undefined) return true; // window
  if (n.nodeType === 9) return true; // document
  return n.tagName === 'BODY' || n.tagName === 'CANVAS';
}

/** The Super, Weather and Charge bits, whose press edge feeds `onAction` in every game (Arcade adds its own in `observe`). */
const ACTION_MASK: Command = Cmd.super | Cmd.weather | Cmd.charge;

/** The Tab pseudo-code `attach` feeds in for a Run Tab (see `tabRun`); never bindable. */
const TAB = 'Tab';

/**
 * Firefox opens its Quick Find bar on these, which takes the focus off the fight; a key the game uses is kept from the browser.
 * Its US key codes, and what it types: other layouts print `'` and `/` on fight keys (AZERTY 4, Swiss and Spanish Minus).
 */
const QUICK_FIND: ReadonlySet<string> = new Set(['Slash', 'Quote']);
const QUICK_FIND_CHARS: ReadonlySet<string> = new Set(['/', "'"]);

/** The browser scrolls the page with these: under a fight, one the game uses must not move the page as well. */
const SCROLL_KEYS: ReadonlySet<string> = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);

const isTyping = (t: EventTarget | null): boolean => {
  const n = t as { tagName?: string; isContentEditable?: boolean } | null;
  return n?.isContentEditable === true || n?.tagName === 'INPUT' || n?.tagName === 'TEXTAREA' || n?.tagName === 'SELECT';
};

/** The keys that press or follow a focused control (the menu keys give a link Space too), and what counts as one. */
const PRESS_KEYS: ReadonlySet<string> = new Set(['Space', 'Enter', 'NumpadEnter']);
const PRESSABLE = 'a[href], button, summary, input, select, textarea';

/** True when a Space or Enter aimed at `t` belongs to a focused control on show: the hero must not act on it too. */
function pressesControl(code: string, t: EventTarget | null): boolean {
  const el = t as Element | null;
  if (!PRESS_KEYS.has(code) || typeof el?.matches !== 'function') return false;
  // `data-fighter-keys`: a box over the fight whose buttons Space and Enter never press (join-in-keys.ts).
  return el.matches(PRESSABLE) && el.closest('[hidden], [inert], [data-fighter-keys]') === null;
}

/** The four swap bits: sent once per press (a key, pad button or slot click), never while held. */
export const SWAP_MASK: Command = Cmd.swap1 | Cmd.swap2 | Cmd.swap3 | Cmd.swap4;
/** How many observations a swap press may wait for a tick on which the sim actually runs its swap system (0.5 s). */
export const SWAP_RETRY_TICKS = 25;

/** Key-ups of a key an on-screen button still holds (app/touch-controls marks them): the fight keeps the key down. */
export const keptDown = new WeakSet<Event>();

type KeyEventSource = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

/** How far the right stick must be pushed to turn Tag into Tag 2: wide, and never short of the deadzone set in Settings. */
const TAG2_STICK_PUSH = 0.5;

const rightStickHeld = (p: PadSnapshot | null): boolean => {
  const push = Math.max(TAG2_STICK_PUSH, getPadDeadzone());
  return p !== null && p.connected !== false && (Math.abs(p.axes[2] ?? 0) > push || Math.abs(p.axes[3] ?? 0) > push);
};

export class KeyboardAgent implements Agent {
  readonly id = 'keyboard';
  private state: KeyState = INITIAL_KEY_STATE;
  private bindings: Bindings;
  private pressed: Command = 0;
  /** Each press of a key since the last observation, so one released before the next tick still counts, and two count twice. */
  private tapped: string[] = [];
  private readonly queue = createPressQueue();
  /** Pad buttons and d-pad held at the last poll, as command bits. All set at first, as `padSwapDown`. */
  private padDown: Command = -1;
  /** Buttons held all through the pause dialog now up (undefined: none is up), and those pressed in it and still down. */
  private heldSincePause: Command | undefined;
  private fromMenu: Command = 0;
  /** True at first: a Start still held from the screen that started the fight is not a press. */
  private startDown = true;
  /** Swap presses waiting for the next observation (a press shorter than a tick, or a retry after a held clock). */
  private swapLatched: Command = 0;
  private lastActions: Command = 0;
  /** Pad buttons held at the last poll, so only a fresh press latches a swap. All set at first: a button still held from the screen that started the fight is not a press. */
  private padSwapDown: Command = SWAP_MASK;
  /** The waiting pad Tag press was made with the right stick held: it asks for the second benched hero. */
  private tag2Latched = false;
  /** The swap bits sent last, the game clock they were sent on and how many times they were retried. */
  private sent: { bits: Command; clock: number; retries: number } | undefined;
  private readonly cheatsEnabled: boolean;
  private readonly assistFlick: AssistFlick = createAssistFlick();
  /** As of the last observation: both benched heroes are up (3v3), so Tag 2 is on offer. */
  private partner2Up = false;
  /** A right-stick flick seen since the last observation, so a flick shorter than a tick is still sent once. */
  private flickLatched = false;

  constructor(private readonly opts: KeyboardAgentOptions) {
    this.bindings = opts.bindings ?? DEFAULT_BINDINGS;
    this.cheatsEnabled = opts.cheatsEnabled ?? import.meta.env.DEV;
  }

  currentBindings(): Bindings {
    return this.bindings;
  }

  /** Whether a key this player has bound is down now. */
  holdsKey(): boolean {
    return [...this.state.held].some((c) => actionForCode(this.bindings, c) !== undefined);
  }

  setBindings(bindings: Bindings): void {
    this.bindings = bindings;
  }

  handle(input: KeyInput): void {
    const r = reduceKey(this.state, input, this.bindings, this.cheatsEnabled);
    // OS key repeat is not a press: it must not re-latch a swap (or any tap) while the key is held.
    // Only a key the state took: a browser shortcut (Ctrl+S) is not a press.
    if (input.type === 'down' && r.state.held.has(input.code) && !input.repeat) {
      const action = actionForCode(this.bindings, input.code);
      // A second key for an action already held is no new press: two keys for Left are not a double tap.
      const twin = action !== undefined && [...r.state.held].some((c) => c !== input.code && actionForCode(this.bindings, c) === action);
      if (!twin) this.tapped.push(input.code);
      if (action !== undefined) this.opts.onKeyUse?.();
    }
    if (input.type === 'blur') {
      this.tapped = [];
      this.queue.drop(-1);
      this.padDown = -1;
      this.swapLatched = 0;
      this.tag2Latched = false;
      this.sent = undefined;
      this.assistFlick.cancel();
      this.flickLatched = false;
    }
    this.state = r.state;
    if (r.effect !== undefined && this.opts.keyEffects !== false) this.opts.onEffect?.(r.effect);
  }

  /** A pointer press on an action slot: its command bits are sent on the next observation only (one tick). */
  press(cmd: Command): void {
    this.pressed |= cmd;
  }

  /**
   * The swap bits of this game. In Arcade bit 10 is the elemental ability (the fourth swap does not exist there): a held
   * command like any other, whose press edge the sim finds itself.
   */
  private swapMask(): Command {
    return this.opts.arcade ? SWAP_MASK & ~(Cmd.elemental | Cmd.cleanse) : SWAP_MASK;
  }

  /** Latches the pad's press edges, so a tap seen by a frame that ran no tick is still sent on the next one. */
  private latchPad(): Command {
    const p = this.opts.gamepad?.() ?? null;
    const assist = this.opts.assist === true;
    if (assist && this.assistFlick.sample(p, this.partner2Up)) this.flickLatched = true;
    const down = commandFromPad(p, true, padConfigFor(this.opts.arcade === true)) & this.swapMask();
    const fresh = down & ~this.padSwapDown;
    this.swapLatched |= fresh;
    if ((fresh & Cmd.swap1) !== 0) {
      if (rightStickHeld(p)) this.tag2Latched = true;
      this.assistFlick.cancel(); // the stick was Tag's modifier, not a flick
    }
    this.padSwapDown = down;
    // Buttons and d-pad only (an endless deadzone leaves the stick out): a stick wobbling on its threshold is not a press to keep.
    const cfg = { ...padConfigFor(this.opts.arcade === true), deadzone: Number.POSITIVE_INFINITY };
    const buttons = commandFromPad(p, true, cfg) & ~this.swapMask();
    this.queue.add(buttons & ~this.padDown);
    this.padDown = buttons;
    this.markMenuPresses(buttons | down);
    return down;
  }

  /** A button first pressed in the pause menu is the menu's: the fight does not see it until it is let go. */
  private markMenuPresses(buttons: Command): void {
    if (this.opts.dialogOpen?.() === true) {
      this.heldSincePause = (this.heldSincePause ?? buttons) & buttons;
      return;
    }
    if (this.heldSincePause !== undefined) this.fromMenu = buttons & ~this.heldSincePause;
    this.heldSincePause = undefined;
    this.fromMenu &= buttons;
  }

  /** Under a covering notice: drops all input, and takes buttons still down afterwards as held from before. */
  private standsDown(): boolean {
    if (this.opts.covered?.() !== true) return false;
    this.releaseAll();
    this.pressed = 0;
    this.padSwapDown = SWAP_MASK;
    this.startDown = true;
    return true;
  }

  /** Call once per rendered frame (also while paused): Start on the pad toggles pause on its press edge. */
  pollPad(): void {
    if (this.standsDown()) return;
    this.latchPad();
    const cfg = padConfigFor(this.opts.arcade === true);
    const e = pauseEdge(this.startDown, this.opts.gamepad?.() ?? null, cfg);
    this.startDown = e.down;
    // In the pause dialog A presses a button and B goes back (ui/pad-nav): Pause rebound to either must not resume over them.
    const menuKey = (cfg.pauseButton === 0 || cfg.pauseButton === 1) && this.opts.dialogOpen?.() === true;
    if (e.pressed && !menuKey) this.opts.onEffect?.('pause');
  }

  /** Drops held keys, e.g. when a dialog takes focus so a key held across it is not replayed. */
  releaseAll(): void {
    this.handle({ type: 'blur', code: '', shiftKey: false, ctrlKey: false, repeat: false });
  }

  observe(view: ObservationView): Command {
    if (this.standsDown()) return 0;
    const capturable = this.opts.capturable(view);
    const arcade = this.opts.arcade;
    this.partner2Up = (view.arcade?.partner2Pm ?? -1) >= 0;
    this.latchPad();
    this.assistFlick.tick();
    const pad = commandFromPad(this.opts.gamepad?.() ?? null, capturable, padConfigFor(arcade === true)) & ~this.fromMenu;
    // Movement and abilities follow the held keys; a swap is an edge: only keys pressed since the last tick (not repeats).
    const swapMask = this.swapMask();
    const snagCmd = arcade ? snagCommand(view.arcade?.snagSlot) : 0;
    const bitsOf = (codes: ReadonlySet<string>): Command =>
      commandFromHeld(this.bindings, codes, capturable, arcade, snagCmd) |
      (arcade && this.opts.tabRun && codes.has(TAB) ? Cmd.run : 0) |
      (this.opts.assist === true ? assistFromHeld(this.bindings, codes, true) : 0);
    const taps = bitsOf(new Set(this.tapped)) & swapMask;
    // A pad's capture press was latched before the view was known; keys were filtered by it already.
    if (!capturable && !arcade) this.queue.drop(Cmd.capture);
    for (const code of this.tapped) this.queue.add(bitsOf(new Set([code])) & ~swapMask);
    this.queue.add(this.pressed & ~swapMask);
    // Only while a second benched hero can come in (3v3, both benched heroes up); otherwise Tag is Tag 1 as ever.
    const tag2 = this.tag2Latched && this.partner2Up;
    const padSwaps = tag2 ? (this.swapLatched & ~Cmd.swap1) | Cmd.swap2 : this.swapLatched;
    let swaps = padSwaps | taps | (this.pressed & swapMask);
    this.swapLatched = 0;
    this.tag2Latched = false;
    const fresh = swaps;
    const clock = this.opts.clock?.();
    const was = this.sent;
    this.sent = undefined;
    if (was && clock !== undefined && clock === was.clock && was.retries < SWAP_RETRY_TICKS) {
      swaps |= was.bits; // the sim held its clock on that tick and never looked at the swap: send it again
    }
    this.tapped = [];
    const down = this.queue.take((bitsOf(this.state.held) | pad) & ~swapMask);
    const cmd = down | swaps | (this.flickLatched ? Cmd.assist : 0);
    this.flickLatched = false;
    this.pressed = 0;
    if (swaps !== 0 && clock !== undefined) this.sent = { bits: swaps, clock, retries: was && swaps === was.bits ? was.retries + 1 : 0 };
    if (fresh !== 0) this.opts.onSwap?.(fresh);
    const actions = arcade ? ACTION_MASK | Cmd.elemental | Cmd.cleanse | Cmd.trap | Cmd.run : ACTION_MASK;
    const edge = cmd & actions & ~this.lastActions;
    this.lastActions = cmd & actions;
    if (edge !== 0) this.opts.onAction?.(edge);
    return cmd;
  }

  /**
   * A human input device has no replayable memory: what is held is the player's live input, which a rollback
   * must not rewind (the recorded commands already carry what was sent). So there is nothing to save.
   */
  save(): AgentState {
    return null;
  }

  load(): void {
    // Live input is never restored.
  }

  /** Only a bare Tab on the page or canvas is Run; every other Tab is left alone so focus can always leave. */
  private isRunTab(k: KeyboardEvent): boolean {
    const bare = !k.shiftKey && !k.ctrlKey && !k.altKey && !k.metaKey;
    return k.code === TAB && this.opts.tabRun === true && bare && isTabRunTarget(k.target);
  }

  /**
   * A bare press of a bound key the browser would act on too: Firefox's Quick Find, or a scroll of the page or canvas. The
   * browser goes by what the key types, so `key` counts too (a numpad key with Num Lock off types an arrow).
   */
  private keptFromBrowser(k: KeyboardEvent): boolean {
    if (k.ctrlKey || k.altKey || k.metaKey) return false;
    const finds = QUICK_FIND.has(k.code) || QUICK_FIND_CHARS.has(k.key);
    const scrolls = SCROLL_KEYS.has(k.code) || SCROLL_KEYS.has(k.key);
    const taken = (finds && !isTyping(k.target)) || (scrolls && isTabRunTarget(k.target));
    return taken && actionForCode(this.bindings, k.code) !== undefined;
  }

  /** Listens on a window-like source; returns a detach function. */
  attach(source: KeyEventSource): () => void {
    // Space and Enter whose first press was the fight's. A key that pressed a control or sent a chat line repeats into
    // the fight once the focus is gone, and must stay the menu's until let go.
    const own = new Set<string>();
    const onKey = (type: 'down' | 'up') => (e: Event) => {
      const k = e as KeyboardEvent;
      if (type === 'up' && keptDown.has(k)) return;
      if (type === 'up' || !k.repeat) own.delete(k.code);
      if (type === 'down' && (k.code === TAB ? !this.isRunTab(k) : pressesControl(k.code, k.target))) return;
      if (type === 'down' && (k.code === TAB || this.keptFromBrowser(k))) k.preventDefault();
      if (type === 'down' && PRESS_KEYS.has(k.code)) {
        if (!k.repeat) own.add(k.code);
        else if (!own.has(k.code)) return;
      }
      this.handle({ type, code: k.code, shiftKey: k.shiftKey, ctrlKey: k.ctrlKey, altKey: k.altKey, metaKey: k.metaKey, repeat: k.repeat });
    };
    const down = onKey('down');
    const up = onKey('up');
    const blur = () => {
      this.releaseAll();
    };
    // A native context menu swallows the keyup of a held key. The canvas cancels its own (no menu opens), so keys stay held there.
    const menu = (e: Event) => {
      if (!e.defaultPrevented) this.releaseAll();
    };
    // The Tab wrap listens on the document, ahead of the window: a Run Tab is claimed on the way down, so focus stays put.
    const claim = (e: Event) => {
      if (this.isRunTab(e as KeyboardEvent)) e.preventDefault();
    };
    source.addEventListener('keydown', claim, true);
    source.addEventListener('keydown', down);
    source.addEventListener('keyup', up);
    source.addEventListener('blur', blur);
    // A tab can be hidden with no blur; the key-up then goes elsewhere. The document's event bubbles to the window.
    source.addEventListener('visibilitychange', blur);
    source.addEventListener('contextmenu', menu);
    return () => {
      source.removeEventListener('contextmenu', menu);
      source.removeEventListener('keydown', claim, true);
      source.removeEventListener('keydown', down);
      source.removeEventListener('keyup', up);
      source.removeEventListener('blur', blur);
      source.removeEventListener('visibilitychange', blur);
    };
  }
}
