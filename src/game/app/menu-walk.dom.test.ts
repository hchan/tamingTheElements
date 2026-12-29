// @vitest-environment happy-dom
// A seeded random walk over the real menu router and screens, the fight faked: clicks, choices, typing, keys, Back and
// Forward, reloads and fight results. After every step the page must still be sound (menu-walk-check-kit.ts).
// Longer hunts: WALK_SEEDS=20 WALK_STEPS=200 (WALK_FIRST picks the first seed, so go on in blocks: every reload keeps its
// module copies, and 40 seeds in one process run out of memory). WALK_SHRINK=1 shortens each failing walk, WALK_ONLY=<part of
// a fault's name> picks which.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawSteps, mulberry32, newHistory, record, settle, wait, type Step } from './menu-walk-kit';
import { check, dialogFaults, saveFaults, type Fault } from './menu-walk-check-kit';

vi.mock('phaser', () => ({ default: { Scene: class { constructor(public key: string) {} } } }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', async () => ({ createGame: (await import('./menu-walk-kit')).fakeGame }));

const vars = import.meta.env as Readonly<Record<string, string | undefined>>;
const env = (name: string, fallback: number): number => Number(vars[name] ?? fallback);
const SEEDS = env('WALK_SEEDS', 3);
const STEPS = env('WALK_STEPS', 80);
const FIRST = env('WALK_FIRST', 1);
const CHECKPOINT = 40;

const errors: string[] = [];
const listeners: Array<{ target: EventTarget; type: string; fn: EventListenerOrEventListenerObject; capture: boolean }> = [];
let replaced = false;
/** `fakeGame` and friends as the page sees them: module copies change with every reload. */
let kit: typeof import('./menu-walk-kit');

const said = (e: unknown): string => (e instanceof Error ? (e.stack ?? e.message) : String(e));
const captureOf = (o: unknown): boolean => (typeof o === 'boolean' ? o : (o as AddEventListenerOptions | undefined)?.capture === true);

/** Counts what is listening on the window and the document, and can take all of it off again. */
function track(target: EventTarget): void {
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  const find = (type: string, fn: unknown, capture: boolean): number => listeners.findIndex((l) => l.target === target && l.type === type && l.fn === fn && l.capture === capture);
  vi.spyOn(target, 'addEventListener').mockImplementation((type, fn, o) => {
    if (!fn) return;
    const capture = captureOf(o);
    if (find(type, fn, capture) < 0) listeners.push({ target, type, fn, capture });
    const drop = (): void => { const i = find(type, fn, capture); if (i >= 0) listeners.splice(i, 1); };
    if (typeof o === 'object') o.signal?.addEventListener('abort', drop);
    if (typeof o === 'object' && o.once === true) add(type, drop, o);
    add(type, fn, o);
  });
  vi.spyOn(target, 'removeEventListener').mockImplementation((type, fn, o) => {
    if (!fn) return;
    const i = find(type, fn, captureOf(o));
    if (i >= 0) listeners.splice(i, 1);
    remove(type, fn, o);
  });
}
const unlisten = (): void => {
  for (const l of [...listeners]) l.target.removeEventListener(l.type, l.fn, l.capture);
  listeners.length = 0;
};

const onError = (e: Event): void => { errors.push(said((e as ErrorEvent).error ?? (e as ErrorEvent).message)); };

/** A fresh page: the modules run again, as after a reload; storage stays. */
async function boot(): Promise<void> {
  unlisten();
  vi.clearAllTimers();
  vi.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
  document.head.replaceChildren();
  for (const a of [...document.documentElement.attributes]) document.documentElement.removeAttribute(a.name);
  kit = await import('./menu-walk-kit');
  kit.dropFights();
  await import('./main');
  await settle();
}

interface Size { readonly listeners: number; readonly timers: number; readonly nodes: number; readonly names: string }
/** What is left running on the main menu once everything had time to end. */
async function size(): Promise<Size> {
  window.location.hash = '#settings';
  await settle();
  window.location.hash = '#main';
  await settle();
  await wait(120_000);
  await settle();
  const names = listeners.map((l) => l.type).sort().join(' ');
  return { listeners: listeners.length, timers: vi.getTimerCount(), nodes: document.querySelectorAll('*').length, names };
}

interface Found { readonly fault: Fault; readonly seed: number; readonly trail: string[]; readonly steps: Step[] }

/** One walk. Returns the first sighting of each fault; `stopAt` ends it as soon as that one shows (for shrinking). */
async function walk(seed: number, steps: readonly Step[], stopAt?: string): Promise<Found[]> {
  localStorage.clear();
  sessionStorage.clear();
  vi.setSystemTime(1_700_000_000_000);
  vi.spyOn(Math, 'random').mockImplementation(mulberry32(seed * 7919));
  window.history.replaceState(null, '', window.location.pathname);
  await boot();
  errors.length = 0;
  const found = new Map<string, Found>();
  const trail: string[] = [];
  const history = newHistory();
  const note = (faults: Fault[], i: number): void => {
    for (const fault of faults) if (!found.has(fault.sig)) found.set(fault.sig, { fault, seed, trail: trail.slice(-14), steps: steps.slice(0, i + 1) });
  };
  let early: Size | undefined;
  for (const [i, step] of steps.entries()) {
    const was = document.activeElement;
    replaced = false;
    let did = `${step.k} (threw)`;
    try {
      did = await kit.act(step, history, boot);
    } catch (e) {
      errors.push(said(e));
    }
    trail.push(did);
    if (!step.quick) {
      await settle();
      await wait(20);
      await settle();
    }
    record(history, replaced);
    if (!step.quick) note(check(step.k === 'reload' ? null : was, did, errors), i);
    if (i % 9 === 8) note(await dialogFaults(), i);
    if (i % 20 === 19) note(await saveFaults(), i);
    if (i % CHECKPOINT === CHECKPOINT - 1) {
      const s = await size();
      record(history, replaced);
      // Once a page, and not a leak: the sound waits for a gesture (3 listeners) and the picker keeps its picks over a reload (1).
      if (early && (s.listeners > early.listeners + 6 || s.timers > early.timers + 3 || s.nodes > early.nodes + 40)) {
        note([{ sig: 'growth', detail: `at step ${String(i)}: ${JSON.stringify(early)} then ${JSON.stringify(s)}` }], i);
      }
      early ??= s;
    }
    if (stopAt !== undefined && found.has(stopAt)) break;
  }
  await settle();
  note(check(null, 'the end', errors), steps.length - 1);
  return [...found.values()];
}

/** The shortest tail of the walk that still shows the fault, then chunks of it taken out while it does. */
async function shrink(f: Found): Promise<Found> {
  let best = f;
  const again = async (steps: Step[]): Promise<Found | undefined> => (await walk(f.seed, steps, f.fault.sig)).find((x) => x.fault.sig === f.fault.sig);
  for (let tail = 2; tail < best.steps.length; tail *= 2) {
    const hit = await again(best.steps.slice(-tail));
    if (hit) best = hit;
  }
  for (let chunk = Math.ceil(best.steps.length / 2); chunk >= 1; chunk = Math.floor(chunk / 2)) {
    for (let from = 0; from < best.steps.length; ) {
      const less = [...best.steps.slice(0, from), ...best.steps.slice(from + chunk)];
      const hit = less.length > 0 ? await again(less) : undefined;
      if (hit) best = hit;
      else from += chunk;
    }
  }
  return best;
}

interface HappySettings { handleDisabledFileLoadingAsSuccess: boolean; navigation: { disableMainFrameNavigation: boolean; disableChildPageNavigation: boolean } }
let offError = (): void => undefined;
beforeEach(() => {
  vi.useFakeTimers();
  // happy-dom loads no style sheets; a <link> the game adds must not count as an error.
  const settings = (window as unknown as { happyDOM: { settings: HappySettings } }).happyDOM.settings;
  settings.handleDisabledFileLoadingAsSuccess = true;
  settings.navigation.disableMainFrameNavigation = true;
  settings.navigation.disableChildPageNavigation = true;
  const add = window.addEventListener.bind(window);
  const remove = window.removeEventListener.bind(window);
  add('error', onError);
  offError = () => { remove('error', onError); };
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
  // happy-dom has no dialog of the browser's own: the player answers at random.
  vi.stubGlobal('confirm', () => Math.random() < 0.5);
  track(window);
  track(document);
  const replace = window.history.replaceState.bind(window.history);
  vi.spyOn(window.history, 'replaceState').mockImplementation((d, u, url) => { replaced = true; replace(d, u, url); });
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { errors.push(a.map(said).join(' ')); });
});
afterEach(() => {
  offError();
  unlisten();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the menus survive random play', () => {
  it(`${String(SEEDS)} walks of ${String(STEPS)} steps leave a sound page after every step`, async () => {
    const found = new Map<string, Found>();
    for (let seed = FIRST; seed < FIRST + SEEDS; seed++) {
      for (const f of await walk(seed, drawSteps(seed, STEPS))) if (!found.has(f.fault.sig)) found.set(f.fault.sig, f);
    }
    const report: string[] = [];
    const only = vars['WALK_ONLY'] ?? '';
    for (const first of [...found.values()].filter((x) => x.fault.sig.includes(only))) {
      const f = env('WALK_SHRINK', 0) ? await shrink(first) : first;
      report.push(`[seed ${String(f.seed)}, ${String(f.steps.length)} steps] ${f.fault.sig}\n  ${f.fault.detail}\n  ${f.trail.join('\n  ')}`);
    }
    expect(report.join('\n\n')).toBe('');
  });
});
