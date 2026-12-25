// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showErrorScreen } from '../boot/error-screen';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { arcadeVersusScreen } from './arcade-versus';
import { CINEMATIC_ID } from './flow-screens';
import { watchLoadingViews } from './loading-back';

/** The battle code, held back until the test lets it arrive. */
const late = vi.hoisted(() => {
  let open = (): void => undefined;
  const arrived = new Promise<void>((r) => {
    open = r;
  });
  return { open: (): void => { open(); }, arrived, createGame: vi.fn(), asked: vi.fn() };
});

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', async () => {
  late.asked();
  await late.arrived;
  return { createGame: late.createGame };
});

let stop: () => void;

beforeEach(() => {
  window.location.hash = '#versus';
  document.body.replaceChildren();
  stop = watchLoadingViews();
});
afterEach(() => {
  stop();
  document.body.replaceChildren();
});

const back = (): HTMLAnchorElement | null => document.querySelector('a[href="#main"]');
const escape = (init: KeyboardEventInit = {}): void => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init }));
};
/** A view as `flow-screens.ts` and `arcade-versus.ts` draw it while the code downloads. */
function loading(id: string, heading: string): HTMLElement {
  const view = document.createElement('div');
  view.id = id;
  const h1 = document.createElement('h1');
  h1.textContent = heading;
  view.append(h1);
  document.body.append(view);
  return view;
}

describe.each([
  ['a fight', 'battle', 'Loading...'],
  ['the intro', CINEMATIC_ID, 'New game'],
])('the loading view of %s', (_name, id, heading) => {
  it('has a Back link and takes Escape until the game is on the page', async () => {
    const view = loading(id, heading);
    await vi.waitFor(() => { expect(back()?.textContent).toBe('Back to menu'); });
    const host = document.createElement('div');
    host.id = 'game';
    view.append(host);
    await vi.waitFor(() => { expect(back()).toBeNull(); });
    escape();
    expect(window.location.hash).toBe('#versus');
  });

  it('goes to the menu on Escape', async () => {
    loading(id, heading);
    await vi.waitFor(() => { expect(back()).not.toBeNull(); });
    escape();
    expect(window.location.hash).toBe('#main');
  });
});

describe('Escape and the Back link stay out of the way', () => {
  it('leaves an Escape that something else used, or that is held down', async () => {
    loading('battle', 'Loading...');
    await vi.waitFor(() => { expect(back()).not.toBeNull(); });
    const own = (e: Event): void => { e.preventDefault(); };
    document.addEventListener('keydown', own);
    escape();
    document.removeEventListener('keydown', own);
    escape({ repeat: true });
    expect(window.location.hash).toBe('#versus');
  });

  it('drops the link when the view turns into an error page', async () => {
    const view = loading('battle', 'Loading...');
    await vi.waitFor(() => { expect(back()).not.toBeNull(); });
    showErrorScreen(view, 'The battle could not start', 'boom');
    await vi.waitFor(() => { expect(view.querySelectorAll('a[href="#main"]')).toHaveLength(1); });
    escape();
    expect(window.location.hash).toBe('#versus');
  });
});

describe('leaving Versus while the battle code downloads', () => {
  it('cancels the fight: the code that arrives late starts nothing', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    const screen = arcadeVersusScreen({ flags: { ...DEFAULT_UI_FLAGS, hero: 'fiara' }, now: () => 1, navigate: vi.fn(), replays: { add: vi.fn() } });
    screen.mount(root);
    await vi.waitFor(() => { expect(late.asked).toHaveBeenCalled(); });
    await vi.waitFor(() => { expect(back()).not.toBeNull(); });
    escape();
    expect(window.location.hash).toBe('#main');
    screen.unmount(); // what the router does for the new hash
    late.open();
    await late.arrived;
    await new Promise((r) => { setTimeout(r, 0); });
    expect(late.createGame).not.toHaveBeenCalled();
    expect(document.querySelector('#game')).toBeNull();
  });
});
