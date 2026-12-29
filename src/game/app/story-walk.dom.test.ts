// @vitest-environment happy-dom
// A seeded random play of the story: Garrison, Battleground, Portal, Objectives and chapters 1 to 5, with losses, Snags,
// leaving at any moment, reloads, export and import, a new save asked for and a database that refuses. After every step what
// is stored and shown must be what was played (story-walk-kit.ts). Longer hunts: STORY_SEEDS=4 STORY_STEPS=1500 (about
// what a new game needs to reach the ending), STORY_FIRST picks the first seed, STORY_LOG=1 with --silent=false prints
// how far each got. A seed per run keeps the memory down.
import 'fake-indexeddb/auto';
import { IDBDatabase, IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonSaying, click, fightNow, freshPage, goTo, pressNow, rest, setDatabase, track } from './career-walk-kit';
import { check } from './menu-walk-check-kit';
import { mulberry32, openModals } from './menu-walk-kit';
import { newWalker, playStep, sameAsPlayed, screenFaults, stored, type Walker } from './story-walk-kit';

const out = vi.hoisted(() => ({ file: '' }));
vi.mock('phaser', () => ({ default: { Scene: class { constructor(public key: string) {} } } }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
// The story cinematic is the third argument, which the menu walk's fake game leaves out: it could never end.
vi.mock('../boot/phaser-config', async () => {
  const { fakeGame } = await import('./menu-walk-kit');
  return { createGame: (parent: HTMLElement, arena: unknown, cinematic: unknown) => fakeGame(parent, cinematic || arena) };
});
vi.mock('../platform/object-url', async (real) => ({ ...(await real<object>()), downloadText: (_name: string, text: string) => { out.file = text; } }));

const vars = import.meta.env as Readonly<Record<string, string | undefined>>;
const env = (name: string, fallback: number): number => Number(vars[name] ?? fallback);
const SEEDS = env('STORY_SEEDS', 1);
const STEPS = env('STORY_STEPS', 1500);
const FIRST = env('STORY_FIRST', 1);
const START = Date.UTC(2026, 11, 28, 12);

const errors: string[] = [];
const said = (e: unknown): string => (e instanceof Error ? (e.stack ?? e.message) : String(e));
const onError = (e: Event): void => { errors.push(said((e as ErrorEvent).error ?? (e as ErrorEvent).message)); };

const KINDS = [['play', 84], ['wander', 8], ['reload', 4], ['db', 1.2], ['export', 1], ['import', 0.5], ['new', 0.5]] as const;
type Kind = (typeof KINDS)[number][0];

let factory = new IDBFactory();
/** The walk's own clock: how long a page took to settle depends on the machine, and a new save draws its hero from the time. */
let clock = START;

/** A new save asked for at its address: mostly declined. */
async function newGameAsked(w: Walker, yes: boolean): Promise<string> {
  await goTo('#newGame');
  await rest(100);
  if (openModals().length > 0) {
    const b = buttonSaying(yes ? 'Start new save' : 'Cancel');
    if (b) pressNow(b);
    await rest(100);
    if (!yes) return 'new save asked, declined';
  }
  const intro = fightNow()?.launch as unknown as { onEnd?: () => void } | undefined;
  vi.setSystemTime(clock);
  intro?.onEnd?.();
  await rest();
  if (w.db === 'failsWrites') return 'new save refused';
  const now = await stored();
  if (now?.chapter !== 1 || now.done || now.heroes.length !== 1 || now.heroes[0]?.xp !== 1) w.faults.push(`a new save is ${JSON.stringify(now)}`);
  if (now) w.story = now;
  w.owed = [];
  return 'new save';
}

async function wander(w: Walker, r: () => number): Promise<string> {
  const h = w.story.heroes[Math.floor(r() * w.story.heroes.length)];
  const places = ['#main', '#help', '#currentObjectives', '#victory', '#garrison', `#character_${h?.id ?? 'x'}`, '#storyMode', '#battleground', '#loading'];
  const to = places[Math.floor(r() * places.length)] ?? '#main';
  await goTo(to);
  return `wander to ${to}`;
}

async function step(w: Walker, kind: Kind, r: () => number): Promise<string> {
  if (kind === 'play') return playStep(w, r);
  if (kind === 'wander') return wander(w, r);
  if (kind === 'new') return newGameAsked(w, r() < 0.15);
  // A full disk that empties again on the same page: a fight that did not save must still get in.
  if (kind === 'db' && w.db === 'failsWrites' && r() < 0.6) {
    w.db = 'works';
    setDatabase(w.db, factory, IDBDatabase);
    return 'the database takes writes again';
  }
  if (kind === 'reload' || kind === 'db') {
    if (kind === 'db') {
      // A refused database keeps to localStorage for the page; a full one comes back soon.
      w.db = w.db === 'works' ? (r() < 0.5 ? 'refused' : 'failsWrites') : 'works';
      setDatabase(w.db, factory, IDBDatabase);
    }
    await freshPage();
    w.owed = [];
    w.last = undefined;
    return `${kind} at ${window.location.hash}, database ${w.db}`;
  }
  // An unsaved fight is carried onto an imported copy of the same game, which the model does not follow: reload first.
  if (kind === 'import' && w.owed.length > 0) return 'no import';
  await goTo('#settings');
  await rest();
  if (kind === 'export') {
    out.file = '';
    const b = buttonSaying('Export save');
    b?.closest('details')?.setAttribute('open', '');
    if (b) pressNow(b);
    await rest();
    if (out.file) w.file = { text: out.file, story: w.story };
    return out.file ? 'export' : 'export refused';
  }
  const input = document.querySelector<HTMLInputElement>('input[type=file]');
  // Mostly kept: an old file would put the story back too often to reach the end.
  if (!input || !w.file || r() < 0.5) return 'no import';
  Object.defineProperty(input, 'files', { configurable: true, value: [new File([w.file.text], 'save.json', { type: 'application/json' })] });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await rest();
  if (!(await click('#confirmDialog button.danger')) ) {
    const yes = buttonSaying('Overwrite save');
    if (!yes) return 'import not asked';
    pressNow(yes);
  }
  await rest();
  if (w.db !== 'failsWrites') w.story = w.file.story;
  return 'import';
}

/** A story already in chapter 3, three fighters nearly at level 15: a short walk can still finish it. */
async function lateStory(w: Walker): Promise<string> {
  const { createSaveStore } = await import('../platform/storage/create-save-store');
  const store = createSaveStore(() => Date.now());
  const save = await store.load();
  const first = save.ok ? save.value.garrison[0] : undefined;
  if (!save.ok || !first) throw new Error('no new save to build on');
  const garrison = ['Fiara', 'Treenoc', first.characterName].map((characterName, i) => ({ ...first, id: `late-${String(i)}`, characterName, experience: 46 + i }));
  const saved = await store.save({ ...save.value, chapter: 3, garrison });
  if (!saved.ok) throw new Error('the late story was not saved');
  await freshPage();
  w.story = (await stored()) ?? w.story;
  return 'start in chapter 3';
}

async function walk(seed: number, late: boolean, steps: number): Promise<{ readonly w: Walker; readonly faults: string[] }> {
  const r = mulberry32(seed);
  localStorage.clear();
  sessionStorage.clear();
  factory = new IDBFactory();
  setDatabase('works', factory, IDBDatabase);
  clock = START;
  vi.setSystemTime(clock);
  vi.spyOn(Math, 'random').mockImplementation(mulberry32(seed * 7919));
  const dice = mulberry32(seed * 104_729);
  vi.spyOn(crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(a: T): T => {
    if (a instanceof Uint32Array) for (let i = 0; i < a.length; i++) a[i] = Math.floor(dice() * 2 ** 32);
    return a;
  });
  window.history.replaceState(null, '', `${window.location.pathname}#main`);
  await freshPage();
  errors.length = 0;
  const w = newWalker();
  const trail: string[] = [await newGameAsked(w, true)];
  if (late) trail.push(await lateStory(w));
  const total = KINDS.reduce((s, [, n]) => s + n, 0);
  // A fault of the new save itself is reported by the first step.
  for (let i = 0; i < steps; i++) {
    let at = r() * total;
    const kind = KINDS.find(([, n]) => (at -= n) < 0)?.[0] ?? 'play';
    const was = document.activeElement;
    let did = `${kind} (threw)`;
    try {
      // The clock moves so that each fight draws its own seed.
      clock += 1000 + Math.floor(r() * 60_000);
      vi.setSystemTime(clock);
      did = await step(w, kind, r);
      await rest();
      await sameAsPlayed(w);
      w.faults.push(...screenFaults(w));
    } catch (e) {
      errors.push(said(e));
    }
    trail.push(did);
    w.best = Math.max(w.best, w.story.chapter);
    w.faults.push(...check(kind === 'play' ? was : null, did, errors).map((f) => f.detail));
    if (w.faults.length > 0) return { w, faults: [`seed ${String(seed)} step ${String(i)}: ${w.faults.join('\n  ')}`, ...trail.slice(-14)] };
  }
  // A finished story ends on its last page, whether or not the walk happened to stop there.
  if (w.story.chapter === 5) {
    await goTo('#main');
    await goTo('#currentObjectives');
    await rest();
    w.faults.push(...screenFaults(w), ...check(null, 'the last page', errors).map((f) => f.detail));
  }
  const found = [...w.faults];
  return { w, faults: found.length > 0 ? [`seed ${String(seed)}: ${found.join('\n  ')}`, ...trail.slice(-14)] : [] };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'Date', 'performance'] });
  const settings = (window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean; navigation: Record<string, boolean> } } }).happyDOM.settings;
  settings.handleDisabledFileLoadingAsSuccess = true;
  settings.navigation['disableMainFrameNavigation'] = true;
  settings.navigation['disableChildPageNavigation'] = true;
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

// A hunt: each seed from a new game for STEPS steps. Without it, two short walks: the early chapters, and the last ones.
const HUNT = ['STORY_SEEDS', 'STORY_STEPS', 'STORY_FIRST'].some((n) => vars[n] !== undefined);
const WALKS = HUNT
  ? Array.from({ length: SEEDS }, (_, i) => ({ from: 'a new game', seed: FIRST + i, late: false, steps: STEPS, chapter: 0, ending: false }))
  : [
      { from: 'a new game', seed: 1, late: false, steps: 60, chapter: 2, ending: false },
      { from: 'chapter 3', seed: 1, late: true, steps: 150, chapter: 5, ending: true },
    ];

describe('random story play', () => {
  it.each(WALKS)('keeps what was played from $from (seed $seed)', { timeout: 600_000 }, async ({ seed, late, steps, chapter, ending }) => {
    const { w, faults } = await walk(seed, late, steps);
    if (vars['STORY_LOG']) console.info(`seed ${String(seed)}: chapter ${String(w.best)}, ${String(w.fights)} fights, ending ${String(w.ending)}`);
    expect(faults).toEqual([]);
    // Without this a walk that lost its way to the fights would pass while playing none. A hunt's seeds vary.
    if (!HUNT) {
      expect(w.best).toBeGreaterThanOrEqual(chapter);
      if (ending) expect(w.ending).toBe(true);
      expect(w.fights).toBeGreaterThan(steps / 8);
    }
  });
});
