// @vitest-environment happy-dom
/**
 * A gamepad pulled out while nothing of the fight is listening yet (the versus splash, the loading screen): the fight starts
 * paused when it was the one in use, and only then. The menu keys, the launch, the Arena and the pause dialog are the real
 * ones; Phaser is faked.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  function Vector2(this: { x: number; y: number }, x = 0, y = 0): void { this.x = x; this.y = y; }
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: { Vector2 }, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

const tour = vi.hoisted(() => ({ launches: [] as unknown[] }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
const phaserConfig = vi.hoisted(() => ({
  createGame: (_host: unknown, launch: unknown) => {
    tour.launches.push(launch);
    return { destroy: () => undefined, events: { once: (_e: string, f: () => void) => { f(); } } };
  },
}));
vi.mock('../boot/phaser-config', () => phaserConfig);
vi.mock('./tour-preload', () => ({
  preloadBattleModules: async () => ({ arcadeSetup: await import('./arcade-setup'), phaserConfig }),
}));

import { installPadNav } from '@ui/pad-nav';
import { DEFAULT_PICK, type ArcadePick } from './arcade-pick';
import { arcadeLaunch } from './arcade-setup';
import { arcadeVersusScreen } from './arcade-versus';
import { JOIN_IN_ID, mountJoinIn } from './join-in-screen';
import { tourScreen } from './tour';
import { isPauseDialogOpen } from '../a11y/pause-dialog';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { forgetJoinedPad } from '../platform/input/pad-join';
import { resetPadUsed } from '../platform/input/pad-used';
import { Arena } from '../scenes/Arena';
import { fakePhaser } from '../scenes/fake-arena-phaser-testkit';
import type { ArenaLaunch } from '../scenes/launch';

const A = 0;
const DOWN = 13;

interface FakePad { index: number; id: string; connected: boolean; axes: number[]; buttons: { pressed: boolean; value: number }[] }
const fakePad = (index: number, id = `pad ${String(index)}`): FakePad => ({ index, id, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });

let pads: (FakePad | null)[] = [];
let frames: (() => void)[] = [];
const teardowns: (() => void)[] = [];

/** One frame of the menus. */
const frame = (): void => { for (const f of frames.splice(0)) f(); };

function press(n: number, button: number): void {
  const b = pads[n]?.buttons[button];
  if (!b) throw new Error('no such button');
  b.pressed = true;
  b.value = 1;
  frame();
  b.pressed = false;
  b.value = 0;
  frame();
}

function pull(n: number): void {
  pads[n] = null;
  window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: { index: n } }));
  frame();
}

const menuPage = (): void => { document.body.innerHTML = '<button id="one">One</button><button id="two">Two</button>'; frame(); };
const loadingPage = (): void => { document.body.innerHTML = '<div id="battle"><h1>Loading...</h1></div>'; frame(); };

interface Fight { readonly paused: () => boolean; readonly end: () => void }

async function start(launch: ArenaLaunch): Promise<Fight> {
  const fake = fakePhaser();
  const arena = new Arena();
  Object.assign(arena, fake.world);
  arena.init(launch);
  arena.create();
  const end = (): void => { fake.events.emit('shutdown'); };
  teardowns.push(end);
  await vi.dynamicImportSettled();
  const driver = (arena as unknown as { driver: { isPausedFor: (who: 'user') => boolean } }).driver;
  return { paused: () => driver.isPausedFor('user') && isPauseDialogOpen(), end };
}

const versus = (pick: Partial<ArcadePick> = {}): Promise<Fight> =>
  start(arcadeLaunch({ ...DEFAULT_PICK, ...pick }, 7, { record: false, replays: { add: () => Promise.resolve(undefined as never) }, onResult: () => undefined, cc: true }));

beforeEach(() => {
  pads = [fakePad(0), fakePad(1), null, null];
  frames = [];
  tour.launches.length = 0;
  localStorage.clear();
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  resetPadUsed();
  forgetJoinedPad();
  teardowns.push(installPadNav(document));
  menuPage();
});
afterEach(() => {
  for (const off of teardowns.splice(0).reverse()) off();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('a gamepad pulled out before the fight', () => {
  it.each(['menu page', 'loading screen'])('Versus the computer, pulled on the %s: the fight starts paused', async (where) => {
    press(0, DOWN);
    if (where === 'loading screen') loadingPage();
    pull(0);
    loadingPage();
    expect((await versus()).paused()).toBe(true);
  });

  it.each([0, 1])('two players, pad %i pulled: the fight starts paused', async (n) => {
    press(0, DOWN);
    press(1, DOWN);
    loadingPage();
    pull(n);
    expect((await versus({ local: true })).paused()).toBe(true);
  });

  it('World Tour, pulled on the versus splash: the fight starts paused', async () => {
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage: localStorage, randomSeed: () => 31 });
    screen.mount(host);
    teardowns.push(() => { screen.unmount(); });
    frame();
    press(0, DOWN);
    document.querySelector('#tourPick form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    document.querySelector<HTMLElement>('#tourFight')?.focus();
    press(0, A);
    const splash = document.querySelector<HTMLElement>('#tourSplash');
    expect(splash).not.toBeNull();
    pull(0);
    splash?.click();
    await vi.waitFor(() => { expect(tour.launches.length).toBe(1); });
    frame();
    expect((await start(tour.launches[0] as ArenaLaunch)).paused()).toBe(true);
  });

  it('pulled once the fight is up, before any press in it: pauses', async () => {
    press(0, DOWN);
    loadingPage();
    const fight = await versus();
    expect(fight.paused()).toBe(false);
    pull(0);
    expect(fight.paused()).toBe(true);
  });

  it('is told once: the next fight starts running', async () => {
    press(0, DOWN);
    loadingPage();
    pull(0);
    const first = await versus();
    expect(first.paused()).toBe(true);
    first.end();
    expect((await versus()).paused()).toBe(false);
  });
});

describe('a fight that starts running', () => {
  it.each([false, true])('a player who never touched the gamepad (two players: %s)', async (local) => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
    loadingPage();
    pull(0);
    const fight = await versus(local ? { local: true } : {});
    expect(fight.paused()).toBe(false);
  });

  it('a player who went from the pad to the keyboard', async () => {
    press(0, DOWN);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
    loadingPage();
    pull(0);
    expect((await versus()).paused()).toBe(false);
  });

  it('a pad put away in the menus, then the mouse', async () => {
    press(0, DOWN);
    pull(0);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    loadingPage();
    expect((await versus()).paused()).toBe(false);
  });

  it.each([0, 3])('a pad plugged back before the fight, as number %i', async (index) => {
    press(0, DOWN);
    loadingPage();
    pull(0);
    pads[index] = fakePad(index, 'pad 0');
    frame();
    expect((await versus()).paused()).toBe(false);
  });

  it('another pad than the player\'s own is pulled', async () => {
    press(0, DOWN);
    loadingPage();
    pull(1);
    expect((await versus()).paused()).toBe(false);
  });

  it('a spare pad bumped on the loading screen and pulled', async () => {
    press(0, DOWN);
    loadingPage();
    press(1, A);
    pull(1);
    expect((await versus()).paused()).toBe(false);
  });
});

describe('a spare gamepad in a two-player fight', () => {
  beforeEach(() => {
    pads = [fakePad(0), fakePad(1), fakePad(2), null];
    frame();
    // The spare is pressed first, so the players' own two are dealt the seats.
    press(2, DOWN);
    press(1, DOWN);
    press(0, DOWN);
    loadingPage();
  });

  it('pulled before the fight: it starts running', async () => {
    pull(2);
    expect((await versus({ local: true })).paused()).toBe(false);
  });

  it('pulled once the fight is up: it runs on; a player\'s own pad still pauses it', async () => {
    const fight = await versus({ local: true });
    pull(2);
    expect(fight.paused()).toBe(false);
    pull(1);
    expect(fight.paused()).toBe(true);
  });

  it.each([0, 1])('player pad %i pulled before the fight: it starts paused', async (n) => {
    pull(n);
    expect((await versus({ local: true })).paused()).toBe(true);
  });
});

describe('two players from the menu, Player 2 on the keyboard', () => {
  /** The Versus page set to two players, Player 1 on pad 0, the spare (pad 1) pressed before it. */
  function picker(): HTMLElement {
    press(1, DOWN);
    press(0, DOWN);
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    const screen = arcadeVersusScreen({ flags: { ...DEFAULT_UI_FLAGS }, now: () => 7, navigate: vi.fn(), replays: { add: () => Promise.resolve(undefined as never) } });
    screen.mount(host);
    teardowns.push(() => { screen.unmount(); });
    const mode = host.querySelector<HTMLSelectElement>('#arcadeMode');
    if (mode) mode.value = 'local';
    mode?.dispatchEvent(new Event('change', { bubbles: true }));
    frame();
    return host;
  }

  /** A key of Player 2's on the picker. */
  const key = (code: string): void => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: code.slice(3).toLowerCase(), bubbles: true }));
  };

  async function fightFrom(host: HTMLElement, loading: () => void = () => undefined): Promise<Fight> {
    host.querySelector('#arcadePick form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    frame();
    loading();
    await vi.waitFor(() => { expect(tour.launches.length).toBe(1); });
    const launch = tour.launches[0] as ArenaLaunch;
    expect(launch.local2).toBe(true);
    return start(launch);
  }

  it.each(['before the fight', 'in the fight'])('the spare pad pulled %s pauses nothing', async (when) => {
    const host = picker();
    key('KeyL');
    key('KeyU');
    const fight = await fightFrom(host, () => { if (when === 'before the fight') pull(1); });
    if (when === 'in the fight') pull(1);
    expect(fight.paused()).toBe(false);
  });

  it('Player 1\'s own pad still pauses', async () => {
    const host = picker();
    key('KeyU');
    const fight = await fightFrom(host);
    pull(0);
    expect(fight.paused()).toBe(true);
  });

  it.each(['before the fight', 'in the fight'])('a second pad Player 2 presses after their keys is theirs: pulled %s, it pauses', async (when) => {
    const host = picker();
    key('KeyU');
    press(1, DOWN);
    const fight = await fightFrom(host, () => { if (when === 'before the fight') pull(1); });
    if (when === 'in the fight') pull(1);
    expect(fight.paused()).toBe(true);
  });
});

describe('a friend who joined by the keyboard', () => {
  /** Player 1 plays on pad 0; the friend presses J and takes a hero, with a second pad lying by. */
  function joinByKey(): void {
    press(1, DOWN);
    press(0, DOWN);
    loadingPage();
    const host = document.createElement('div');
    document.body.append(host);
    const off = mountJoinIn(host, [DEFAULT_PICK.player, DEFAULT_PICK.enemy], (h) => h, () => undefined, 'fight');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', code: 'KeyJ', bubbles: true }));
    const hero = host.querySelector<HTMLButtonElement>(`#${JOIN_IN_ID} button`);
    expect(hero).not.toBeNull();
    hero?.click();
    off();
    host.remove();
  }

  it.each(['before the fight', 'in the fight'])('has no pad to lose: the second one pulled %s pauses nothing', async (when) => {
    joinByKey();
    if (when === 'before the fight') pull(1);
    const fight = await versus({ local: true });
    if (when === 'in the fight') pull(1);
    expect(fight.paused()).toBe(false);
  });

  it('Player 1\'s own pad still pauses', async () => {
    joinByKey();
    const fight = await versus({ local: true });
    pull(0);
    expect(fight.paused()).toBe(true);
  });
});
