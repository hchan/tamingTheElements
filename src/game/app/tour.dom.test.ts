// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { FIRST_RUN_KEY } from './first-run-hint';
import { ARCADE_RACES } from './arcade-pick';
import { TOUR_KEY, loadRun } from './tour-store';
import { serializeRun, startRun, type TourRun } from './tour-model';
import { createPauseDialog } from '../a11y/pause-dialog';
import { tourScreen, type TourDeps } from './tour';
import { lostCard } from './tour-cards';
import { TOUR_AGAIN_ID, TOUR_ENDING_ID } from '@ui/screens/tour';
import { setSavedPrefs } from '../platform/a11y/prefs';

const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');

function fakeStorage(initial?: TourRun): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void; data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial) data.set(TOUR_KEY, serializeRun(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

let reduceMotion = false;
beforeEach(() => {
  localStorage.removeItem(FIRST_RUN_KEY);
  reduceMotion = false;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: q.includes('reduce') && reduceMotion, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  localStorage.removeItem(FIRST_RUN_KEY);
  for (const s of rigs.splice(0)) s.unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
  setSavedPrefs({});
  document.body.replaceChildren();
});

const rigs: Array<{ unmount: () => void }> = [];
interface Rig {
  host: HTMLElement;
  navigate: ReturnType<typeof vi.fn>;
  storage: ReturnType<typeof fakeStorage>;
  screen: ReturnType<typeof tourScreen>;
}

function mount(saved?: TourRun, over: Partial<TourDeps> = {}): Rig {
  const host = document.createElement('div');
  document.body.append(host);
  const navigate = vi.fn();
  const storage = fakeStorage(saved);
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true },
    navigate,
    storage,
    randomSeed: () => 99,
    ...over,
  });
  screen.mount(host);
  rigs.push(screen);
  return { host, navigate, storage, screen };
}

const $ = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing`);
  return e;
};
const heading = (host: HTMLElement): string => host.querySelector('h1')?.textContent ?? '';
const saved = (r: Rig): TourRun | undefined => loadRun(r.storage);
const press = (k: string, target: EventTarget = document.body): KeyboardEvent => {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  target.dispatchEvent(ev);
  return ev;
};
const pickTeam = (a: string, b: string, c: string): void => {
  ($('arcadeHero1') as HTMLSelectElement).value = a;
  ($('arcadeHero2') as HTMLSelectElement).value = b;
  ($('arcadeHero3') as HTMLSelectElement).value = c;
  document.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
};

describe('pick and start', () => {
  it('with no saved run shows the picker and focuses its heading', () => {
    const r = mount();
    expect(r.host.querySelector('#tourPick')).not.toBeNull();
    expect(heading(r.host)).toBe('World Tour');
    expect(r.host.querySelector('#tourStart')?.textContent).toBe('Start tour');
    expect(document.activeElement).toBe(r.host.querySelector('h1'));
    expect(saved(r)).toBeUndefined();
  });

  it('starting saves a fresh run with the chosen team and the fixed seed flag, then shows stage 1', () => {
    const r = mount(undefined, { flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true, seed: 42 } });
    pickTeam(B, C, A);
    expect(saved(r)).toMatchObject({ seed: 42, hero: [B, C, A], stage: 0, continues: 3, status: 'playing' });
    expect(saved(r)?.roster?.length).toBeGreaterThan(3);
    expect(r.host.querySelector('#tourStage')).not.toBeNull();
    expect(heading(r.host)).toBe('Stage 1 of 9');
    expect($('tourFight').textContent).toBe('Fight');
  });

  it('uses the random seed when no seed flag is set and replaces repeated heroes with distinct ones', () => {
    const r = mount();
    pickTeam(A, A, A);
    const run = saved(r);
    expect(run?.seed).toBe(99);
    expect(new Set(run?.hero).size).toBe(3);
    expect(run?.hero[0]).toBe(A);
  });
});

describe('resume', () => {
  const mid: TourRun = { ...startRun([A, B, C], 5), stage: 4, continues: 2 };

  it('offers Resume and New tour for a run in progress, describing it', () => {
    const r = mount(mid);
    expect(r.host.querySelector('#tourResume')).not.toBeNull();
    expect(r.host.querySelector('#tourResumeRun')?.textContent).toBe('Resume');
    expect(r.host.textContent).toMatch(/stage 5 of 9, 2 continues left/);
  });

  it('says "1 continue left" (singular) when one continue remains', () => {
    const r = mount({ ...mid, continues: 1 });
    expect(r.host.textContent).toContain('1 continue left');
    expect(r.host.textContent).not.toContain('1 continues left');
  });

  it('a tour lost with no continues left is called ended, and one press of See results shows its summary', () => {
    const r = mount({ ...mid, continues: 0, status: 'lost' });
    expect(r.host.textContent).toContain('Your last tour ended at stage 5 of 9: no continues left');
    expect(r.host.textContent).not.toContain('in progress');
    expect($('tourResumeRun').textContent).toBe('See results');
    $('tourResumeRun').click();
    expect(heading(r.host)).toBe('Game over');
  });

  it('a defeat with a continue left is still a tour in progress', () => {
    const r = mount({ ...mid, status: 'lost' });
    expect(r.host.textContent).toContain('A tour is in progress: stage 5 of 9, 2 continues left');
    expect($('tourResumeRun').textContent).toBe('Resume');
  });

  it('Resume goes to the saved stage and keeps the run', () => {
    const r = mount(mid);
    $('tourResumeRun').click();
    expect(heading(r.host)).toBe('Stage 5 of 9');
    expect(saved(r)).toEqual(mid);
  });

  it('New tour shows the picker and keeps the saved run until a team is started', () => {
    const r = mount(mid);
    $('tourNew').click();
    expect(r.host.querySelector('#tourPick')).not.toBeNull();
    expect(saved(r)).toEqual(mid);
  });

  it('finished runs are not offered for resume', () => {
    expect(mount({ ...mid, status: 'over' }).host.querySelector('#tourPick')).not.toBeNull();
    document.body.replaceChildren();
  });

  it('a saved won run reopens the victory screen, not the picker (qa-r25)', () => {
    const host = mount({ ...mid, stage: 8, status: 'won' }).host;
    expect(host.querySelector('#tourPick')).toBeNull();
    expect(host.querySelector(`#${TOUR_ENDING_ID} h1`)?.textContent).toBe('The tour is complete!');
    expect(host.querySelectorAll(`#${TOUR_ENDING_ID} .tourVictoryTeam li`)).toHaveLength(3);
    expect(host.querySelector(`#${TOUR_AGAIN_ID}`)).not.toBeNull();
  });

  it('ignores a corrupt save', () => {
    const storage = fakeStorage();
    storage.data.set(TOUR_KEY, '{not json');
    const host = document.createElement('div');
    const s = tourScreen({ flags: DEFAULT_UI_FLAGS, navigate: () => undefined, storage, randomSeed: () => 1 });
    rigs.push(s);
    s.mount(host);
    expect(host.querySelector('#tourPick')).not.toBeNull();
  });
});

describe('defeat flow', () => {
  const lost = (continues: number): TourRun => ({ ...startRun([A, B, C], 5), stage: 2, continues, status: 'lost' });

  it('offers Continue (spending one) and Give up after a loss', () => {
    const r = mount(lost(2));
    $('tourResumeRun').click();
    expect(heading(r.host)).toBe('Defeat at Stage 3 of 9');
    expect(r.host.textContent).toContain('2 of 3 continues left.');
    const cont = $('tourContinue') as HTMLButtonElement;
    expect(cont.textContent).toBe('Continue (2 left)');
    cont.click();
    expect(saved(r)).toMatchObject({ status: 'playing', continues: 1, stage: 2 });
    expect(heading(r.host)).toBe('Stage 3 of 9');
  });

  it('the stage card says "No continues left" instead of "0 of 3" (qa-r28)', () => {
    const r = mount({ ...startRun([A, B, C], 5), stage: 2, continues: 0 });
    $('tourResumeRun').click();
    expect(r.host.textContent).toContain('Continues: None, a defeat ends the tour');
    expect(r.host.textContent).not.toContain('0 of 3');
  });

  it('disables Continue when none are left and says the tour is over', () => {
    // The card as it stands right after the last defeat; coming back to it later goes straight to the summary.
    const goOn = vi.fn();
    const card = lostCard(lost(0), 'Stage 3 of 9', goOn, vi.fn());
    document.body.append(card);
    expect(($('tourContinue') as HTMLButtonElement).disabled).toBe(true);
    $('tourContinue').click();
    expect(goOn).not.toHaveBeenCalled();
    expect(card.textContent).toContain('No continues left: the tour is over.');
    expect(card.textContent).not.toContain('0 of 3');
    expect($('tourContinue').textContent).toBe('Continue');
  });

  it('Give up ends the run on a Game over card and Play again clears it back to the picker', () => {
    const r = mount(lost(1));
    $('tourResumeRun').click();
    $('tourGiveUp').click();
    expect(saved(r)).toMatchObject({ status: 'lost', continues: 1 });
    $('tourGiveUp').click();
    expect(saved(r)?.status).toBe('over');
    expect(r.host.querySelector('#tourOver')).not.toBeNull();
    expect(heading(r.host)).toBe('Game over');
    $(TOUR_AGAIN_ID).click();
    expect(r.storage.data.has(TOUR_KEY)).toBe(false);
    expect(r.host.querySelector('#tourPick')).not.toBeNull();
  });
});

describe('the gold action of a card', () => {
  const run: TourRun = { ...startRun([A, B, C], 5), stage: 2, continues: 1 };
  // It is drawn as the chosen one, so Enter must press it; a key already on its way from the fight must not.
  const taken = (id: string): void => {
    expect(document.activeElement).toBe($(id));
    expect($(id).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))).toBe(false);
  };

  it('has the focus on the resume, defeat and game over cards', () => {
    mount({ ...run, status: 'lost' });
    taken('tourResumeRun');
    $('tourResumeRun').click();
    taken('tourContinue');
    $('tourGiveUp').click();
    $('tourGiveUp').click();
    taken(TOUR_AGAIN_ID);
  });

  it('has the focus on the Challenges card', () => {
    mount({ ...run, status: 'playing' });
    $('tourChallenges').click();
    taken('tourDaily');
  });
});

describe('stage card controls fact', () => {
  const playing: TourRun = { ...startRun([A, B, C], 5), stage: 1 };
  const kbds = (host: HTMLElement): string[] => [...host.querySelectorAll('[data-fact="controls"] kbd')].map((k) => k.textContent);
  it('is key chips and stays the last fact', () => {
    vi.useFakeTimers();
    const r = mount(playing);
    $('tourResumeRun').click();
    const facts = [...r.host.querySelectorAll('p.tourFact')];
    expect(facts.at(-1)?.getAttribute('data-fact')).toBe('controls');
    expect(facts.at(-1)?.classList.contains('tourKeys')).toBe(true);
    expect(kbds(r.host)).toEqual(expect.arrayContaining(['W', 'A', 'S', 'D', '1', '2', '7', '6', '5', '9']));
  });
  it('names the controls once, until Fight is pressed', () => {
    vi.useFakeTimers();
    const r = mount(playing);
    $('tourResumeRun').click();
    const fact = r.host.querySelector('[data-fact="controls"]');
    expect(fact?.textContent).toMatch(/^Controls:/);
    expect(fact?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
    expect(localStorage.getItem(FIRST_RUN_KEY)).toBeNull();
    $('tourFight').click();
    expect(localStorage.getItem(FIRST_RUN_KEY)).toBe('1');
    r.screen.unmount();
    const again = mount(playing);
    $('tourResumeRun').click();
    expect(again.host.querySelector('[data-fact="controls"]')).toBeNull();
  });
});

describe('versus splash and battle start', () => {
  const playing: TourRun = { ...startRun([A, B, C], 5), stage: 1 };

  function toStage(): Rig {
    const r = mount(playing);
    $('tourResumeRun').click();
    return r;
  }

  it('Fight shows a splash naming both leads, then the battle starts after 1.2 s', () => {
    vi.useFakeTimers();
    const r = toStage();
    $('tourFight').click();
    expect(r.host.querySelector('#tourSplash')).not.toBeNull();
    expect(r.host.textContent).toContain('You:');
    expect(r.host.textContent).toContain('Opponent:');
    expect(r.host.querySelectorAll('.vsBenchName')).toHaveLength(4);
    vi.advanceTimersByTime(1199);
    expect(r.host.querySelector('#tourSplash')).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(r.host.querySelector('#tourSplash')).toBeNull();
    expect(r.host.querySelector('#battle')).not.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('Escape in a battle pauses instead of leaving to the menu', () => {
    vi.useFakeTimers();
    const r = toStage();
    $('tourFight').click();
    vi.advanceTimersByTime(1200);
    expect(r.host.querySelector('#battle')).not.toBeNull();
    const onPause = vi.fn();
    const dialog = createPauseDialog({ onPause, onResume: vi.fn() });
    press('Escape');
    expect(r.navigate).not.toHaveBeenCalled();
    expect(onPause).toHaveBeenCalledTimes(1);
    dialog.destroy();
  });

  it.each([['Enter'], [' ']])('%j skips the splash at once', (k) => {
    vi.useFakeTimers();
    const r = toStage();
    $('tourFight').click();
    expect(press(k).defaultPrevented).toBe(true);
    expect(r.host.querySelector('#battle')).not.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a click on the splash skips it, and other keys do not', () => {
    vi.useFakeTimers();
    const r = toStage();
    $('tourFight').click();
    press('a');
    expect(r.host.querySelector('#tourSplash')).not.toBeNull();
    $('tourSplash').click();
    expect(r.host.querySelector('#battle')).not.toBeNull();
  });

  it('holdSplash pins the splash (no timer) until a key or click', () => {
    vi.useFakeTimers();
    const r = mount(playing, { flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true, holdSplash: true } });
    $('tourResumeRun').click();
    $('tourFight').click();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(r.host.querySelector('#tourSplash')).not.toBeNull();
    press('Enter');
    expect(r.host.querySelector('#battle')).not.toBeNull();
  });

  it('a held (repeating) Enter does not skip the splash', () => {
    vi.useFakeTimers();
    const r = mount(playing, { flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true, holdSplash: true } });
    $('tourResumeRun').click();
    $('tourFight').click();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }));
    expect(r.host.querySelector('#tourSplash')).not.toBeNull();
  });

  it('reduced motion skips the splash entirely', () => {
    reduceMotion = true;
    const r = toStage();
    $('tourFight').click();
    expect(r.host.querySelector('#tourSplash')).toBeNull();
    expect(r.host.querySelector('#battle')).not.toBeNull();
  });

  it('saved Reduce motion (OS query off) skips the splash', () => {
    setSavedPrefs({ reduceMotion: true });
    const r = toStage();
    $('tourFight').click();
    expect(r.host.querySelector('#tourSplash')).toBeNull();
    expect(r.host.querySelector('#battle')).not.toBeNull();
  });

  it('saved Reduce motion (OS query off) drops the map pin pulse', () => {
    const pulses = (): number => toStage().host.querySelectorAll('animate').length;
    const on = pulses();
    expect(on).toBeGreaterThan(0);
    for (const s of rigs.splice(0)) s.unmount();
    document.body.replaceChildren();
    setSavedPrefs({ reduceMotion: true });
    expect(pulses()).toBe(0);
  });

  it('without WebGL the battle area shows the WebGL error instead of loading', () => {
    reduceMotion = true;
    const r = toStage();
    $('tourFight').click();
    expect($('battle').querySelector('[role="alert"] h1')?.textContent).toBe('WebGL is required');
    expect(saved(r)).toEqual(playing);
  });

  it('leaving the screen during the splash never starts a battle', () => {
    vi.useFakeTimers();
    const r = toStage();
    $('tourFight').click();
    r.screen.unmount();
    vi.advanceTimersByTime(5000);
    press('Enter');
    expect(document.getElementById('battle')).toBeNull();
    expect(r.host.children).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('Escape and unmount', () => {
  it('Escape on any card goes to the main menu, but not from inside a select or when already handled', () => {
    const r = mount();
    const select = $('arcadeHero1');
    press('Escape', select);
    expect(r.navigate).not.toHaveBeenCalled();
    const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    const claim = (e: Event): void => { e.preventDefault(); };
    document.body.addEventListener('keydown', claim);
    document.body.dispatchEvent(handled);
    document.body.removeEventListener('keydown', claim);
    expect(r.navigate).not.toHaveBeenCalled();
    expect(press('Escape').defaultPrevented).toBe(true);
    expect(r.navigate).toHaveBeenCalledExactlyOnceWith('main');
  });

  it('unmount removes the view and the Escape listener, and can be called twice', () => {
    const r = mount();
    r.screen.unmount();
    r.screen.unmount();
    expect(r.host.children).toHaveLength(0);
    press('Escape');
    expect(r.navigate).not.toHaveBeenCalled();
  });
});

const nextTurn = (): Promise<void> => new Promise<void>((r) => {
  (globalThis as unknown as { setImmediate: (f: () => void) => void }).setImmediate(r);
});
const proc = (globalThis as unknown as { process: { on: (e: string, f: (r: unknown) => void) => void; off: (e: string, f: (r: unknown) => void) => void } }).process;
describe('stage card when the tour-select chunk fails to load', () => {
  const rejections: unknown[] = [];
  const onReject = (e: unknown): void => { rejections.push(e); };
  afterEach(() => {
    proc.off('unhandledRejection', onReject);
    vi.doUnmock('@ui/screens/tour-select');
  });

  it('keeps the plain stage card and raises no unhandled rejection', async () => {
    rejections.length = 0;
    proc.on('unhandledRejection', onReject);
    vi.resetModules();
    vi.doMock('@ui/screens/tour-select', () => { throw new Error('chunk gone'); });
    const { tourScreen: fresh } = await import('./tour');
    const host = document.createElement('div');
    document.body.append(host);
    const screen = fresh({
      flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true },
      navigate: vi.fn(),
      storage: fakeStorage(),
      randomSeed: () => 99,
    });
    screen.mount(host);
    rigs.push(screen);
    ($('arcadeHero1') as HTMLSelectElement).value = A;
    ($('arcadeHero2') as HTMLSelectElement).value = B;
    ($('arcadeHero3') as HTMLSelectElement).value = C;
    document.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await nextTurn();
    await nextTurn();
    expect(rejections).toEqual([]);
    expect(host.querySelector('#tourStage')).not.toBeNull();
  });
});
