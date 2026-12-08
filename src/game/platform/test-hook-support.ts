/** Leaf pieces of the e2e hook (listener tally, teardown latch, combo probe shape); no dependency on the hook itself. */

/** One visible combo counter as drawn (Hud px unless it says world or page), for the combo-anchor specs. */
export interface ComboProbe {
  team: 0 | 1;
  hits: number;
  live: boolean;
  anchored: boolean;
  mode: 'anchored' | 'band';
  stuck: boolean;
  settled: boolean;
  /** The drawn box (top-left and displayed size). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The natural spot (centre x, bottom y) and where the placement is heading. */
  base: { x: number; y: number };
  target: { x: number; y: number };
  scale: number;
  popMax: number;
  alpha: number;
  /** Shown offsets from the natural spot. */
  dx: number;
  dy: number;
  /** The victim's head: world (ax, ay) and Hud (headX, headY). */
  ax: number;
  ay: number;
  headX: number;
  headY: number;
  lane: { x: number; y: number; w: number; h: number };
  laneTop: number;
  ceil: number;
  numberH: number;
  maxSlide: number;
  avoid: { x: number; y: number; w: number; h: number }[];
  frame: { x: number; y: number; w: number; h: number };
  /** The Arena camera's world view. */
  view: { x: number; y: number; w: number; h: number };
  /** Hud px per world px. */
  s: number;
  /** The drawn box as a page (CSS px) rect, computed when probed. */
  css: { x: number; y: number; w: number; h: number };
}

/** Live count of listeners added through `counted`, exposed by the test hook to catch leaks. */
export const listenerCount = { n: 0 };

/** Resolves when the most recent game teardown (Phaser destroys asynchronously) has finished. */
export const teardown: { settled: Promise<void> } = { settled: Promise.resolve() };

type Add = EventTarget['addEventListener'];
type Remove = EventTarget['removeEventListener'];

/** Wraps an event target so every add/remove is tallied in `listenerCount`. */
export function counted<T extends Pick<EventTarget, 'addEventListener' | 'removeEventListener'>>(target: T): T {
  const add: Add = (type, listener, options) => {
    target.addEventListener(type, listener, options);
    listenerCount.n++;
  };
  const remove: Remove = (type, listener, options) => {
    target.removeEventListener(type, listener, options);
    listenerCount.n--;
  };
  return new Proxy(target, {
    get(t, prop) {
      if (prop === 'addEventListener') return add;
      if (prop === 'removeEventListener') return remove;
      const v = Reflect.get(t, prop, t) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v;
    },
  });
}
