/**
 * Joining by gamepad: Start on a pad Player 1 is not using opens the hero picker, and that pad then chooses in it. The menu
 * pad (Player 1's) is left to `ui/pad-nav`, which drives any open dialog; another pad is read here, so Player 1's cannot
 * choose the friend's hero.
 */
import { menuStickThreshold } from '../platform/input/pad-bindings';
import { createPinnedPad, firstPad, type PadSnapshot } from '../platform/input/pad-select';
import { PAD_START, playerOneKeepsStart, playerOneStartPad, startPadPick } from '../platform/input/pad-join';
import { screenCovered } from '../platform/input/screen-cover';

/** What the join screen gives the watcher. */
export interface JoinPadScreen {
  readonly root: HTMLElement;
  phase(): 'closed' | 'open' | 'picking' | 'joined';
  /** Start on a free pad: open the picker. */
  press(): void;
  cancel(): void;
  /** What the prompt adds after the join key. */
  say(words: string): void;
}

const BTN_A = 0;
const BTN_B = 1;

type Act = 'back' | 'on' | 'a' | 'b';

function read(pad: PadSnapshot): ReadonlySet<Act> {
  const down = (b: number): boolean => pad.buttons[b]?.pressed === true;
  const x = pad.axes[0] ?? 0;
  const y = pad.axes[1] ?? 0;
  const stick = menuStickThreshold();
  const acts: [Act, boolean][] = [
    ['back', down(12) || down(14) || x < -stick || y < -stick],
    ['on', down(13) || down(15) || x > stick || y > stick],
    ['a', down(BTN_A)],
    ['b', down(BTN_B)],
  ];
  return new Set(acts.filter(([, on]) => on).map(([a]) => a));
}

function readPads(): PadSnapshot[] {
  try {
    const all: ArrayLike<PadSnapshot | null> = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    return Array.from(all).filter((p): p is PadSnapshot => p !== null && p.connected !== false);
  } catch {
    return []; // refused by a permissions policy (the game framed in another page)
  }
}

/** A dialog over the fight (the pause screen) keeps Start for itself. */
const dialogUp = (root: HTMLElement): boolean =>
  [...document.querySelectorAll('[aria-modal="true"]')].some((m) => m !== root && m.closest('[hidden], [inert]') === null);

interface Chooser {
  drive(pad: PadSnapshot): void;
  /** The pause screen or a notice is over the picker: nothing pressed before or under it is a choice after it. */
  skip(pad: PadSnapshot | undefined): void;
}

/** One pad's choosing in the picker: the d-pad or stick moves between the heroes, A takes one and B leaves, both on release. */
function createChooser(screen: JoinPadScreen, first: PadSnapshot): Chooser {
  let was = read(first);
  const armed = new Set<Act>();
  const heroes = (): HTMLButtonElement[] => [...screen.root.querySelectorAll('button')];
  const move = (by: 1 | -1): void => {
    const all = heroes();
    const at = all.findIndex((b) => b === document.activeElement);
    all[at < 0 ? 0 : (at + by + all.length) % all.length]?.focus({ focusVisible: true });
  };
  const take = (): void => {
    const focused = heroes().find((b) => b === document.activeElement);
    if (focused) focused.click();
    else move(1);
  };
  const drive = (pad: PadSnapshot): void => {
    const now = read(pad);
    for (const a of now) {
      if (was.has(a)) continue;
      if (a === 'back') move(-1);
      else if (a === 'on') move(1);
      else armed.add(a);
    }
    was = now;
    if (!now.has('a') && armed.delete('a')) take();
    else if (!now.has('b') && armed.delete('b')) screen.cancel();
  };
  const skip = (pad: PadSnapshot | undefined): void => {
    if (pad) was = read(pad);
    armed.clear();
  };
  return { drive, skip };
}

/** Watches for Start on a free pad while the screen is up; returns the remover. */
export function watchJoinPads(screen: JoinPadScreen): () => void {
  const seatOne = createPinnedPad(0);
  const start = new Map<number | undefined, boolean>();
  // A Start still held from the screen before is not a press.
  for (const p of readPads()) start.set(p.index, p.buttons[PAD_START]?.pressed === true);
  let choosing: { readonly index: number | undefined; readonly chooser: Chooser | undefined } | undefined;
  let said = '';
  let raf = 0;

  const open = (pad: PadSnapshot, pads: readonly PadSnapshot[]): void => {
    startPadPick(pad);
    screen.press();
    const menuPad = firstPad(pads)?.index === pad.index;
    // The dialog marks switch menu pad navigation on; the join screen takes them off when the picker closes.
    if (menuPad) {
      screen.root.setAttribute('role', 'dialog');
      screen.root.setAttribute('aria-modal', 'true');
      screen.root.setAttribute('aria-label', 'Pick your hero');
    }
    choosing = { index: pad.index, chooser: menuPad ? undefined : createChooser(screen, pad) };
  };

  const poll = (): void => {
    const pads = readPads();
    const own = playerOneStartPad(pads, seatOne(pads));
    const kept = playerOneKeepsStart();
    const free = pads.filter((p) => !(kept && p.index === own?.index));
    const words = free.length === 0 ? '' : `, or Start on a ${kept ? 'second ' : ''}gamepad`;
    if (words !== said) {
      said = words;
      screen.say(words);
    }
    if (screen.phase() !== 'picking') choosing = undefined;
    const mine = pads.find((p) => p.index === choosing?.index);
    const covered = screenCovered();
    if (choosing && (covered || dialogUp(screen.root))) {
      choosing.chooser?.skip(mine);
    } else if (choosing) {
      // Unplugged: nobody is left to choose or leave, and Player 1's pad cannot close a second pad's picker.
      if (mine) choosing.chooser?.drive(mine);
      else screen.cancel();
    }
    for (const p of pads) {
      const down = p.buttons[PAD_START]?.pressed === true;
      const pressed = down && start.get(p.index) !== true;
      start.set(p.index, down);
      if (pressed && !covered && free.includes(p) && screen.phase() === 'open' && !dialogUp(screen.root)) open(p, pads);
    }
  };

  const tick = (): void => {
    raf = requestAnimationFrame(tick);
    poll();
  };
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick);
  return () => { if (raf) cancelAnimationFrame(raf); };
}
