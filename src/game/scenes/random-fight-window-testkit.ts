/**
 * What happens around a random fight, not in it: the window is resized or goes full screen, a gamepad is plugged in, used and
 * unplugged, and the settings change. Used by random-fight-testkit.ts.
 */
import type { Obj } from './fake-arena-phaser-testkit';

export interface Settings { reduceMotion: boolean; highContrast: boolean; showNumbers: boolean }

/** The fake scale manager both scenes share. */
export interface FakeScale {
  width: number;
  height: number;
  parentSize: { width: number; height: number };
  gameSize: { width: number; height: number };
  displaySize: { width: number; height: number };
  setGameSize: (w: number, h: number) => void;
  emit: (name: string, ...args: unknown[]) => boolean;
}

/** Windows from tiny to ultra wide, a tall one, and a hidden one. */
const SIZES = [[1280, 720], [1920, 1080], [2560, 1080], [3440, 1440], [800, 600], [640, 360], [900, 1000], [0, 0]] as const;

/** Gives the fake a scale that keeps the size it is set to, and returns a resize to a random window. */
export function resizer(scale: FakeScale, camera: Obj, rnd: (n: number) => number): () => void {
  const set = (w: number, h: number): void => {
    Object.assign(scale, { width: w, height: h, gameSize: { width: w, height: h } });
    Object.assign(camera, { width: w, height: h });
  };
  scale.setGameSize = (w, h) => {
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) console.error(`the game was sized ${String(w)}x${String(h)}`);
    set(w, h);
  };
  return () => {
    const [w, h] = SIZES[rnd(SIZES.length)] as readonly [number, number];
    scale.parentSize = { width: w, height: h };
    scale.displaySize = { width: w, height: h };
    scale.emit('resize', scale.gameSize, scale.gameSize, scale.displaySize);
    if (rnd(2) === 0) document.dispatchEvent(new Event('fullscreenchange'));
  };
}

interface Pad {
  id: string;
  index: number;
  connected: boolean;
  mapping: string;
  buttons: { pressed: boolean; value: number }[];
  axes: number[];
}

/** Up to two gamepads that come, press and leave; `restore` takes `navigator.getGamepads` back. */
export function gamepads(rnd: (n: number) => number): { step: () => void; restore: () => void } {
  const slots: (Pad | null)[] = [null, null, null, null];
  const before = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [...slots] });
  const tell = (type: string, pad: Pad): void => {
    const e = new Event(type);
    Object.defineProperty(e, 'gamepad', { value: pad });
    window.dispatchEvent(e);
  };
  const step = (): void => {
    const i = rnd(2);
    const pad = slots[i];
    if (!pad) {
      if (rnd(250) !== 0) return;
      const made: Pad = { id: 'pad', index: i, connected: true, mapping: 'standard', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
      slots[i] = made;
      tell('gamepadconnected', made);
    } else if (rnd(300) === 0) {
      slots[i] = null;
      pad.connected = false;
      tell('gamepaddisconnected', pad);
    } else if (rnd(10) === 0) {
      const b = pad.buttons[rnd(17)] as { pressed: boolean; value: number };
      b.pressed = !b.pressed;
      b.value = b.pressed ? 1 : 0;
      if (rnd(3) === 0) pad.axes[rnd(4)] = [-1, 0, 0, 1][rnd(4)] as number;
      if (pad.buttons.filter((x) => x.pressed).length > 3) for (const x of pad.buttons) Object.assign(x, { pressed: false, value: 0 });
    }
  };
  const restore = (): void => {
    if (before) Object.defineProperty(navigator, 'getGamepads', before);
    else delete (navigator as { getGamepads?: unknown }).getGamepads;
  };
  return { step, restore };
}

/** A random change of Reduce motion, High contrast or damage numbers. */
export function newSettings(settings: Settings, rnd: (n: number) => number): void {
  Object.assign(settings, { reduceMotion: rnd(2) === 0, highContrast: rnd(2) === 0, showNumbers: rnd(2) === 0 });
}
