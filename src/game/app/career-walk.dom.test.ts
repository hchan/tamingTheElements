// @vitest-environment happy-dom
// Seeded random careers: long runs of finished fights across World Tour, its Challenges, Versus and Practice, with reloads
// at any moment, a second tab, export and import, a new day and a refused database. After every step what is stored must be
// what was played (career-model-kit.ts). Longer hunts: CAREER_SEEDS=10 CAREER_STEPS=400, CAREER_FIRST picks the first seed.
import 'fake-indexeddb/auto';
import { IDBDatabase, IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardFaults, cardNow, newCareer, newTab, noteBonus, see, storedFaults, tourStep, type Career, type Tab } from './career-model-kit';
import { buttonSaying, click, fightNow, freshPage, goTo, pressNow, rest, setDatabase, track } from './career-walk-kit';
import { check } from './menu-walk-check-kit';
import { mulberry32, visible } from './menu-walk-kit';

const out = vi.hoisted(() => ({ file: '' }));
vi.mock('phaser', () => ({ default: { Scene: class { constructor(public key: string) {} } } }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', async () => ({ createGame: (await import('./menu-walk-kit')).fakeGame }));
vi.mock('../platform/object-url', async (real) => ({ ...(await real<object>()), downloadText: (_name: string, text: string) => { out.file = text; } }));

const vars = import.meta.env as Readonly<Record<string, string | undefined>>;
const env = (name: string, fallback: number): number => Number(vars[name] ?? fallback);
// The committed walk is one seed that reaches all four World Tour fights and the Bonus Stage, in a few seconds.
const SEEDS = env('CAREER_SEEDS', 1);
const STEPS = env('CAREER_STEPS', 100);
const FIRST = env('CAREER_FIRST', 5);
const START = Date.UTC(2026, 11, 28, 12);
const DAY = 86_400_000;

const errors: string[] = [];
const said = (e: unknown): string => (e instanceof Error ? (e.stack ?? e.message) : String(e));
const onError = (e: Event): void => { errors.push(said((e as ErrorEvent).error ?? (e as ErrorEvent).message)); };

const KINDS = [['tour', 70], ['reload', 8], ['other', 6], ['day', 3], ['versus', 2], ['practice', 1], ['leave', 3], ['export', 2], ['import', 2], ['db', 2]] as const;
type Kind = (typeof KINDS)[number][0];

interface Walk {
  readonly career: Career;
  tab: Tab;
  /** The export last downloaded, and the clears it holds. */
  file?: { readonly text: string; readonly clears: number };
}

async function reload(w: Walk): Promise<void> {
  await freshPage();
  w.tab = newTab();
}

/** The same page opened beside this one: it plays a while on the same storage and is closed again. */
async function otherTab(w: Walk, r: () => number): Promise<string> {
  const mine = document.getElementById('menu');
  const app = mine?.parentElement;
  if (!mine || !app) return 'no page';
  // The first tab goes to the back: a Bonus Stage on it pauses.
  window.dispatchEvent(new Event('blur'));
  mine.remove();
  const host = document.createElement('main');
  host.id = 'menu';
  app.append(host);
  const [{ tourScreen }, { getUiFlags }] = await Promise.all([import('./tour'), import('../platform/flags')]);
  const second = tourScreen({ flags: getUiFlags(''), navigate: () => undefined, storage: localStorage, randomSeed: () => Math.floor(r() * 2 ** 32) });
  second.mount(host);
  await rest();
  const tab = newTab();
  const did: string[] = [];
  const steps = 1 + Math.floor(r() * 6);
  for (let i = 0; i < steps; i++) {
    noteBonus(w.career, tab);
    did.push(await tourStep(w.career, tab, r(), r()));
  }
  second.unmount();
  host.remove();
  app.append(mine);
  window.dispatchEvent(new StorageEvent('storage', { key: 'tte.tour.v1' }));
  await rest();
  return `other tab: ${did.join('; ')}`;
}

/** A fight that no career record counts: Versus, or a Practice lesson. */
async function sideFight(route: string): Promise<string> {
  await goTo(route);
  if (route === '#versus') await click('#arcadeStart');
  await rest(100);
  const f = fightNow();
  if (!f) return `${route}: no fight`;
  const end = { activeSlot: 0, capturedIndices: [], winner: 0 as const, rounds: [2, 0] as [number, number] };
  window.dispatchEvent(new Event('tte:fight-over'));
  f.launch?.onDecided?.(end);
  f.launch?.onEnd?.(end);
  await rest();
  return `${route}: a fight`;
}

async function step(w: Walk, kind: Kind, r: () => number): Promise<string> {
  const c = w.career;
  if (kind === 'tour') {
    if (window.location.hash !== '#play') {
      await goTo('#play');
      w.tab = newTab();
      return 'open World Tour';
    }
    return tourStep(c, w.tab, r(), r());
  }
  if (kind === 'reload') {
    await reload(w);
    return `reload at ${window.location.hash}`;
  }
  if (kind === 'other') return otherTab(w, r);
  if (kind === 'day') {
    const by = r() < 0.75 ? 1 : r() < 0.6 ? 92 : -92;
    const to = Math.min(START + 270 * DAY, Math.max(START, Date.now() + by * DAY));
    const days = Math.round((to - Date.now()) / DAY);
    vi.setSystemTime(to);
    return `the clock moves ${String(days)} days`;
  }
  w.tab.fight = undefined;
  if (kind === 'versus') return sideFight('#versus');
  if (kind === 'practice') return sideFight('#tutorial');
  if (kind === 'leave') {
    await goTo(r() < 0.5 ? '#main' : '#help');
    return `leave to ${window.location.hash}`;
  }
  if (kind === 'db') {
    const mode = c.db === 'works' ? (r() < 0.5 ? 'refused' : 'failsWrites') : 'works';
    c.db = mode;
    setDatabase(mode, factory, IDBDatabase);
    await reload(w);
    return `the database ${mode}`;
  }
  await goTo('#settings');
  if (kind === 'export') {
    out.file = '';
    const b = buttonSaying('Export save');
    b?.closest('details')?.setAttribute('open', '');
    if (b) pressNow(b);
    await rest();
    if (out.file) w.file = { text: out.file, clears: c.clears };
    return out.file ? 'export' : 'export refused';
  }
  const input = document.querySelector<HTMLInputElement>('input[type=file]');
  if (!input || !w.file) return 'nothing to import';
  Object.defineProperty(input, 'files', { configurable: true, value: [new File([w.file.text], 'save.json', { type: 'application/json' })] });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await rest();
  const yes = buttonSaying('Overwrite save');
  if (!yes) return 'import not asked';
  pressNow(yes);
  await rest();
  if (c.db !== 'failsWrites') c.clears = w.file.clears;
  return 'import';
}

/** Buttons with nothing to read. */
const emptyButtons = (): string[] =>
  [...document.querySelectorAll('button')].filter((b) => visible(b) && !b.textContent.trim() && !b.getAttribute('aria-label')).map((b) => `empty button ${b.outerHTML.slice(0, 100)}`);

let factory = new IDBFactory();

async function walk(seed: number): Promise<string[]> {
  const r = mulberry32(seed);
  localStorage.clear();
  sessionStorage.clear();
  factory = new IDBFactory();
  setDatabase('works', factory, IDBDatabase);
  vi.setSystemTime(START);
  vi.spyOn(Math, 'random').mockImplementation(mulberry32(seed * 7919));
  // Run seeds too, so that a failing seed plays the same way again.
  const dice = mulberry32(seed * 104_729);
  vi.spyOn(crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(a: T): T => {
    if (a instanceof Uint32Array) for (let i = 0; i < a.length; i++) a[i] = Math.floor(dice() * 2 ** 32);
    return a;
  });
  window.history.replaceState(null, '', `${window.location.pathname}#play`);
  await freshPage();
  errors.length = 0;
  const w: Walk = { career: newCareer(), tab: newTab() };
  const trail: string[] = [];
  const total = KINDS.reduce((s, [, n]) => s + n, 0);
  let checked: Element | null = null;
  for (let i = 0; i < STEPS; i++) {
    let at = r() * total;
    const kind = KINDS.find(([, n]) => (at -= n) < 0)?.[0] ?? 'tour';
    const was = document.activeElement;
    let did = `${kind} (threw)`;
    try {
      noteBonus(w.career, w.tab);
      did = await step(w, kind, r);
      await rest();
    } catch (e) {
      errors.push(said(e));
    }
    trail.push(did);
    const faults = storedFaults(w.career);
    const card = cardNow();
    // Another tab leaves this one's cards as they were, so only a card drawn here is compared.
    if (card && card !== checked && kind !== 'other' && w.tab.seen === localStorage.getItem('tte.tour.v1')) faults.push(...cardFaults(w.career, card));
    checked = card;
    // Without this a walk that lost sight of its fights would pass while playing none.
    if (cardNow()?.id === 'battle' && !fightNow()) faults.push('a battle with no fight to end');
    faults.push(...emptyButtons(), ...check(kind === 'tour' ? was : null, did, errors).map((f) => f.detail));
    if (faults.length > 0) return [`seed ${String(seed)} step ${String(i)}: ${faults.join('\n  ')}`, ...trail.slice(-14)];
    if (kind === 'reload' || kind === 'db') see(w.tab);
  }
  return [];
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'Date', 'performance'] });
  const settings = (window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean; navigation: Record<string, boolean> } } }).happyDOM.settings;
  settings.handleDisabledFileLoadingAsSuccess = true;
  settings.navigation['disableMainFrameNavigation'] = true;
  settings.navigation['disableChildPageNavigation'] = true;
  // A browser gives an option its words as `label`; happy-dom leaves it empty, and Versus names its buttons from it.
  Object.defineProperty(HTMLOptionElement.prototype, 'label', { configurable: true, get(this: HTMLOptionElement) { return this.getAttribute('label') ?? this.textContent; } });
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }));
  track(window);
  track(document);
  vi.spyOn(console, 'error').mockImplementation((...a) => { errors.push(a.map(said).join(' ')); });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  window.addEventListener('error', onError);
});
afterEach(() => {
  setDatabase('works', factory, IDBDatabase);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('random careers', () => {
  it.each(Array.from({ length: SEEDS }, (_, i) => FIRST + i))('keeps what was played (seed %i)', async (seed) => {
    expect(await walk(seed)).toEqual([]);
  });
});
