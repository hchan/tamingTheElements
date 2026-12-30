import { el } from '@ui/dom';
import { keptDown } from '../input/keyboard-agent';
import { ALL_ABILITIES, CHARACTERS, GUARD_MAX, METER_BAR, RUN_AWAY_NAME, RUN_TOWARDS_NAME, WEATHER_CHARGE_FULL, WEATHER_RANGED_KINDS, heroStyleOf, type CharacterId, type RenderView } from '@core/index';
import { touchHaptic } from '../platform/a11y/touch-layout';
import { actionKeyLabel, getBindings, type Bindings } from '../platform/input/bindings';
import { cleanseClockOf } from '../hud/cleanse-clock';
import { fillPercent } from '../hud/meter-math';
import { ceilSecs } from '../hud/stun-secs';

/** Cooldown text: whole seconds left, rounded up. */
const cdText = (left: number): string => `${String(ceilSecs(left))}s`;

/** Shared on-screen touch controls of the Arcade battle (Arcade Versus and the World Tour fight); DOM only, no Phaser. */

/**
 * Touch buttons, transparent overlays on the matching boxes of the canvas action bar (all on the left, none on the right): Super, Guard (hold), Dash, Weather and Charge (FUN-DESIGN 2.5, 2.7, 2.8,
 * 2.14, 2.17), in a tag team Tag (2.6: the first swap key) and in 3v3 Tag 2 (the second swap key, WP-arcade-3v3), then Trap
 * (WP 39) and Element (2.24, the hero's elemental ability), always there.
 */
export const TOUCH = ['Super', 'Guard', 'Dash', 'Weather', 'Charge', 'Tag', 'Tag2', 'Trap', 'Element', 'Cleanse', 'Run'] as const;
type TouchLabel = (typeof TOUCH)[number];
const TOUCH_KEY = {
  Super: 'super', Guard: 'guard', Dash: 'dash', Weather: 'weather', Charge: 'charge', Tag: 'slot3', Tag2: 'slot4', Trap: 'trap',
  Element: 'elemental', Cleanse: 'cleanse', Run: 'run',
} as const;
/**
 * The key shown on a button: the one name the action bar's box wears (`actionKeyLabel`), so a layout preset reads the same on the
 * bar and here; on the default keys that is the numbered row of FUN-DESIGN 2.17. It names a key, not a position, so hiding Charge
 * for a team without a melee hero never renumbers the others. An unbound action wears none: any fixed number would name a key
 * that does something else, or nothing.
 */
export function touchKeyLabel(label: TouchLabel, bindings: Bindings = getBindings()): string {
  return actionKeyLabel(bindings, TOUCH_KEY[label]) ?? '';
}

/**
 * True when the race is melee: the rule the sim uses for Charge (`RANGED`): HERO_STYLE for a hero, else (the boss, the dummy)
 * a primary ability kind outside WEATHER_RANGED_KINDS.
 */
export function isMeleeRace(race: CharacterId): boolean {
  const style = heroStyleOf(race);
  if (style !== undefined) return style === 'melee';
  const def = CHARACTERS.find((c) => c.id === race);
  const kind = ALL_ABILITIES.find((d) => d.id === def?.abilities[0])?.kind ?? '';
  return !WEATHER_RANGED_KINDS.includes(kind);
}

/**
 * Ready state in words (never colour alone) for a button, from the render view of team `side` (an online guest is 1); '' when the view does not expose it
 * (no arcade read-outs, or no active hero). Super and Weather read their fill, Tag its swap cooldown, Dash and Charge their cooldown
 * in seconds ('ready' when up; Charge reads '' for a ranged hero, which has none), Guard its meter (a guard that is up reads 'guarding').
 */
export function touchStatus(label: TouchLabel, view: RenderView, side: 0 | 1 = 0): string {
  const ar = view.arcade();
  if (label === 'Super') return fill(ar?.meter[side] ?? 0, METER_BAR);
  if (label === 'Weather') return fill(ar?.weatherCharge[side] ?? 0, WEATHER_CHARGE_FULL);
  if (label === 'Tag' || label === 'Tag2') {
    const bar = view.actionBar(side);
    if (!bar) return '';
    const left = Math.max(0, bar.swapReadyTick - bar.tick);
    return left === 0 ? 'ready' : cdText(left);
  }
  if (label === 'Dash' || label === 'Guard' || label === 'Charge') {
    const id = ar?.active(side) ?? -1;
    if (ar === undefined || id < 0) return '';
    if (label === 'Guard') return ar.guarding(id) ? 'guarding' : fill(ar.guard(id), GUARD_MAX);
    const left = label === 'Dash' ? ar.dashIn(id) : ar.chargeIn(id);
    return left < 0 ? '' : left === 0 ? 'ready' : cdText(left);
  }
  if (label === 'Element') {
    // 'on' while the buff runs, then seconds left or 'ready' (short: the square never overflows); '' for a hero with none.
    const bar = view.actionBar(side);
    const e = bar?.elemental;
    if (!bar || !e) return '';
    const left = Math.max(0, e.readyTick - bar.tick);
    return bar.tick < e.activeUntil ? 'on' : left > 0 ? cdText(left) : 'ready';
  }
  if (label === 'Cleanse') {
    const bar = view.actionBar(side);
    const id = ar?.active(side) ?? -1;
    if (!bar || id < 0) return '';
    const left = cleanseClockOf(view).leftIn(id, bar.tick);
    return left > 0 ? cdText(left) : 'ready';
  }
  if (label === 'Run') {
    // 'on' while the run lasts, then seconds left or 'ready' (short: the square never overflows).
    const bar = view.actionBar(side);
    const r = bar?.run;
    if (!bar || !r) return '';
    const left = Math.max(0, r.readyTick - bar.tick);
    return bar.tick < r.activeUntil ? 'on' : left > 0 ? cdText(left) : 'ready';
  }
  // Trap
  const t = view.actionBar(side)?.trap;
  if (!t) return '';
  const left = Math.max(0, t.readyTick - (view.actionBar(side)?.tick ?? 0));
  return left > 0 ? cdText(left) : t.count >= t.max ? 'full' : 'ready';
}

function fill(v: number, full: number): string {
  return v >= full ? 'ready' : `${String(fillPercent(v, full))}%`;
}

/** Writes a button's text, one left-aligned line each: the key (the icon is CSS, before it), the name, then the state when there is one. */
export function setTouchText(b: HTMLButtonElement, label: TouchLabel, status = '', run?: boolean): void {
  // The Run button is named for the hero: Run Away (ranged) or Run Towards (melee); plain "Run" until the view says which.
  const name = label === 'Tag2' ? 'Tag 2' : label === 'Run' ? (run === undefined ? 'Run' : run ? RUN_AWAY_NAME : RUN_TOWARDS_NAME) : label;
  const key = touchKeyLabel(label, fightKeys.get(b)?.());
  const text = `${key}\n${name}`;
  // Only write what changed: rewriting identical text or a label makes screen readers re-announce the control.
  const shown = status === '' ? text : `${text}\n${status}`;
  if (b.textContent === shown) return;
  b.textContent = shown;
  // The visible key stays in the accessible name (WCAG 2.5.3 label in name): "9 Super, 40%".
  const spoken = `${key} ${name}`;
  b.setAttribute('aria-label', status === '' ? spoken : `${spoken}, ${status}`);
}

/**
 * The buttons in DOM order for `append`: Tab must follow the visual left-to-right, top-to-bottom order. Slot 0 (Super) sits lowest and
 * rightmost, the last slot (Element) highest and leftmost, so the DOM order is the slot order reversed.
 */
export function inVisualOrder(buttons: readonly HTMLButtonElement[]): HTMLButtonElement[] {
  return [...buttons].reverse();
}

/** Refreshes the state words of `buttons` four times a second off `view`; stops once they leave the page. */
export function watchTouch(buttons: readonly HTMLButtonElement[], view: RenderView, side: 0 | 1 = 0): void {
  const timer = setInterval(() => {
    // A button removed mid-hold gets no blur or pointerup: let go of its key here, so it is never stuck down.
    for (const b of buttons) if (!b.isConnected) releaseTouch(b);
    if (buttons.every((b) => !b.isConnected)) {
      clearInterval(timer);
      return;
    }
    for (const b of buttons) {
      const label = TOUCH.find((l) => b.id === `arcade${l}`);
      if (label) setTouchText(b, label, touchStatus(label, view, side), label === 'Run' ? view.actionBar(side)?.run?.away : undefined);
    }
  }, 250);
}

/** The key set of the fight a button was made for, when that is not simply the saved one. */
const fightKeys = new WeakMap<HTMLButtonElement, () => Bindings>();

/** Releases whatever a button still holds (pointer, key, min-hold timer); see `touchButton`. */
const releasers = new WeakMap<HTMLButtonElement, () => void>();

/** Lets go of a held key and clears the min-hold timer of `b`; a no-op for a button that holds nothing. */
export function releaseTouch(b: HTMLButtonElement): void {
  releasers.get(b)?.();
}

/** Shortest time a keyboard activation holds the action (about five sim ticks), so a quick tap is never a one-frame press. */
export const MIN_KEY_HOLD_MS = 100;

/**
 * Button over the arena for touch: it holds the first key bound to its action (the arena's keyboard agent
 * listens on window) for as long as the finger is down; an unbound action does nothing. Focusable: Enter or Space
 * held does the same as a finger. Ids `arcadeSuper`, `arcadeGuard`, `arcadeDash`, `arcadeWeather`, `arcadeCharge`, `arcadeTag`, `arcadeTag2`, `arcadeTrap`, `arcadeElement`, `arcadeCleanse`, `arcadeRun` (Run Away or Run Towards, last).
 */
export function touchButton(label: TouchLabel, keys?: () => Bindings): HTMLButtonElement {
  const b = el('button', 'menuButton');
  if (keys) fightKeys.set(b, keys);
  setTouchText(b, label);
  b.type = 'button';
  b.id = `arcade${label}`;
  // A transparent overlay: it is laid over its box on the canvas action bar (`src/game/hud/touch-overlay.ts`), which draws the icon, key and
  // cooldown. Only the slot order is kept, as data.
  b.className = `menuButton touchBtn touchBtn-${label}`;
  holdAction(b, TOUCH_KEY[label], keys);
  return b;
}

/** Keys the player is holding on the keyboard itself: the events the buttons send are left out. */
const keyboardHeld = new Set<string>();
const sent = new WeakSet<Event>();
/** The buttons holding a key now, each with the key and what lets the button go. */
const holding = new Map<() => void, string>();
function sendKey(type: 'keydown' | 'keyup', code: string): void {
  const e = new KeyboardEvent(type, { code });
  sent.add(e);
  window.dispatchEvent(e);
}
if (typeof window !== 'undefined') {
  const drop = (): void => { keyboardHeld.clear(); };
  window.addEventListener('keydown', (e) => { if (!sent.has(e)) keyboardHeld.add(e.code); }, true);
  // A Mac sends no key-up for a key let go while Command is down.
  window.addEventListener('keyup', (e) => {
    if (sent.has(e)) return;
    if (/^Meta/.test(e.code)) drop();
    else keyboardHeld.delete(e.code);
    // A button still holds this key: the fight must not lift it.
    if ([...holding.values()].includes(e.code)) keptDown.add(e);
  }, true);
  // A key-up or button-up may never come: the window is away, the tab hidden or a browser menu up. Forget the keys and let
  // every button go, or a button later leaves its key down for good, taking it for one still held on the keyboard.
  const lose = (): void => {
    drop();
    for (const release of [...holding.keys()]) release();
  };
  window.addEventListener('blur', lose);
  window.addEventListener('visibilitychange', lose);
  window.addEventListener('contextmenu', (e) => { if (!e.defaultPrevented) lose(); });
}

/** Wires `b` to hold the first key bound to `action` while a finger or Enter/Space holds it (shared by the overlays and the strike buttons). */
function holdAction(b: HTMLButtonElement, action: Parameters<typeof actionKeyLabel>[1], keys: () => Bindings = getBindings): void {
  let code: string | undefined;
  // Pointer and keyboard hold the action separately: the key goes up only when neither is still holding it.
  let byPointer = false;
  let byKey = false;
  let keyDownAt = 0;
  let keyTimer: ReturnType<typeof setTimeout> | undefined;
  const sync = (): void => {
    if (code === undefined || byPointer || byKey) return;
    // A key the player also holds on the keyboard stays down: its own key-up lets it go.
    holding.delete(releaseAll);
    if (!keyboardHeld.has(code)) sendKey('keyup', code);
    code = undefined;
  };
  const press = (): boolean => {
    if (code === undefined) {
      code = keys()[action][0];
      if (code === undefined) return false;
      sendKey('keydown', code);
      holding.set(releaseAll, code);
    }
    return true;
  };
  const releasePointer = (): void => {
    byPointer = false;
    sync();
  };
  const releaseKey = (): void => {
    if (keyTimer !== undefined) clearTimeout(keyTimer);
    keyTimer = undefined;
    byKey = false;
    sync();
  };
  // No browser menu over the fight.
  b.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.button > 0) return; // the main button only
    if (press()) {
      touchHaptic();
      byPointer = true;
      b.setPointerCapture(e.pointerId);
    }
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, releasePointer);
  // Keyboard, switch and screen-reader users: Enter or Space holds the action like a finger does (same keydown, then keyup).
  // The real key event stops here so Enter or Space never reaches the arena's own bindings or fires a click. A quick tap is held at
  // least MIN_KEY_HOLD_MS, so the 50 Hz sim always sees the key down for a tick or more.
  const activation = (e: KeyboardEvent): boolean => e.key === 'Enter' || e.key === ' ';
  b.addEventListener('keydown', (e) => {
    // A Ctrl, Command or Alt chord is not a game press; its keyup still lets a held key go.
    if (!activation(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (byKey) {
      // A second tap inside the min-hold window: the key is still down, so the hold carries on for another full minimum.
      if (keyTimer !== undefined) {
        clearTimeout(keyTimer);
        keyTimer = undefined;
        keyDownAt = Date.now();
      }
      return;
    }
    if (press()) {
      byKey = true;
      keyDownAt = Date.now();
    }
  });
  b.addEventListener('keyup', (e) => {
    if (!activation(e)) return;
    e.preventDefault();
    // Not this button's press: the key went down on the fight before focus came here, so its release must get there too.
    if (!byKey) return;
    e.stopPropagation();
    const wait = MIN_KEY_HOLD_MS - (Date.now() - keyDownAt);
    if (wait > 0) keyTimer = setTimeout(releaseKey, wait);
    else releaseKey();
  });
  const releaseAll = (): void => {
    releasePointer();
    releaseKey();
  };
  b.addEventListener('blur', releaseAll);
  releasers.set(b, releaseAll);
}

/**
 * The buttons of a battle with this many heroes a side: Super, Guard, Dash, Weather, Charge, plus Tag (2 heroes) and Tag 2 (3), then Trap
 * Element, Cleanse and Run.
 * `keys` gives the key set the fight reads; absent, the buttons keep the keys saved now, so a rebind in another tab does not
 * reach them. `melee` says whether each of the player's heroes is melee; when given and none is, Charge is left out (it is a
 * melee-only ability) and the rest close the gap, keeping their numbers.
 */
export function touchButtons(heroes: 1 | 2 | 3, melee?: readonly boolean[], keys?: () => Bindings): HTMLButtonElement[] {
  const saved = getBindings();
  const fight = keys ?? (() => saved);
  const noCharge = melee !== undefined && !melee.some(Boolean);
  return [...TOUCH.slice(0, heroes + 4).filter((l) => !(noCharge && l === 'Charge')), 'Trap' as const, 'Element' as const, 'Cleanse' as const, 'Run' as const].map((l) => touchButton(l, fight));
}
