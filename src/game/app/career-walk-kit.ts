// The page under the seeded random careers (career-walk.dom.test.ts). Not a test file.
// It reloads the app over the same storage, ends the faked fight, moves the clock and refuses the database.
import { vi } from 'vitest';
import type { FakeFight } from './menu-walk-kit';

export type Outcome = 'win' | 'lose' | 'draw' | 'quit';

/** The fight fake and the settling. */
let hands: typeof import('./menu-walk-kit') | undefined;

/** The real `setImmediate`: fake-indexeddb runs on it, and the walk's fake timers leave it alone. */
const tick = (): Promise<void> => new Promise((done) => { (globalThis as unknown as { setImmediate: (fn: () => void) => void }).setImmediate(done); });

/** Lets imports, timers due now and database requests finish. */
export async function rest(ms = 20): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await hands?.settle();
    for (let j = 0; j < 12; j++) await tick();
    await hands?.wait(i === 0 ? ms : 0);
  }
}

const listeners: Array<{ target: EventTarget; type: string; fn: EventListenerOrEventListenerObject; capture: boolean }> = [];
const captureOf = (o: unknown): boolean => (typeof o === 'boolean' ? o : (o as AddEventListenerOptions | undefined)?.capture === true);

/** Records what listens on the window and the document, so a reload can take all of it off again. */
export function track(target: EventTarget): void {
  const add = target.addEventListener.bind(target);
  vi.spyOn(target, 'addEventListener').mockImplementation((type, fn, o) => {
    if (!fn) return;
    listeners.push({ target, type, fn, capture: captureOf(o) });
    add(type, fn, o);
  });
}
const unlisten = (): void => {
  for (const l of listeners.splice(0)) l.target.removeEventListener(l.type, l.fn, l.capture);
};

/** A fresh page: the modules run again, as after a reload; storage stays. */
export async function freshPage(): Promise<void> {
  unlisten();
  vi.clearAllTimers();
  vi.resetModules();
  const app = document.createElement('div');
  app.id = 'app';
  document.body.replaceChildren(app);
  document.head.replaceChildren();
  if (!hands) {
    hands = await import('./menu-walk-kit');
    // Loaded here, on the first page: the mocked phaser config is made once and tells the copy of the fight fake that was
    // current then. Left to the first fight, a reload before it would leave this kit looking at another copy.
    await import('../boot/phaser-config');
  }
  hands.dropFights();
  await import('./main');
  await rest();
}

export const fightNow = (): FakeFight | undefined => hands?.liveFight();
export const pressNow = (e: HTMLElement): void => { hands?.press(e); };

const end = (outcome: Outcome) => {
  const winner = outcome === 'win' ? 0 : outcome === 'lose' ? 1 : -1;
  return { activeSlot: 0, capturedIndices: [], winner, rounds: [winner === 0 ? 2 : 0, winner === 1 ? 2 : 0] as [number, number] };
};

/** The knockout, as the arena tells it: the result is decided. Give up has no knockout and no match end. */
export function decideFight(f: FakeFight, outcome: Outcome): void {
  if (outcome === 'quit') {
    f.launch?.onConcede?.(0);
    return;
  }
  window.dispatchEvent(new Event('tte:fight-over'));
  f.launch?.onDecided?.(end(outcome));
}

/** The match end, after the K.O. banner. */
export function finishFight(f: FakeFight, outcome: Outcome): void {
  if (outcome !== 'quit') f.launch?.onEnd?.(end(outcome));
}

/** Go to a route and let it mount. */
export async function goTo(hash: string): Promise<void> {
  if (window.location.hash === hash) return;
  window.location.hash = hash;
  await rest();
}

export async function click(selector: string): Promise<boolean> {
  const e = document.querySelector<HTMLButtonElement>(selector);
  if (!e || e.disabled) return false;
  hands?.press(e);
  await rest();
  return true;
}

export const buttonSaying = (words: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === words);

export type Database = 'works' | 'refused' | 'failsWrites';

const real: { transaction?: IDBDatabase['transaction'] } = {};
/** What the next pages get from the database: it works, it cannot be opened, or every write to it fails. */
export function setDatabase(mode: Database, factory: IDBFactory, database: { prototype: object }): void {
  const proto = database.prototype as { transaction: IDBDatabase['transaction'] };
  const transaction = (real.transaction ??= proto.transaction);
  globalThis.indexedDB = mode === 'refused'
    ? ({ open: () => { throw new DOMException('refused', 'SecurityError'); } } as unknown as IDBFactory)
    : factory;
  proto.transaction = mode === 'failsWrites'
    ? function (this: IDBDatabase, ...args) {
        if (args[1] === 'readwrite') throw new DOMException('full', 'QuotaExceededError');
        return transaction.apply(this, args);
      }
    : transaction;
}
