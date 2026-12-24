// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES } from './arcade-pick';

const h = vi.hoisted(() => ({ boards: [] as number[], fights: 0 }));

vi.mock('./board-open', () => ({ launchBoard: (_b: HTMLElement, seed: number) => void h.boards.push(seed) }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({
  createGame: () => {
    h.fights += 1;
    return { destroy: () => undefined, events: { once: () => undefined } };
  },
}));
vi.mock('@ui/screens/tour-select', () => ({ enhanceStage: () => undefined }));
vi.mock('./arcade-setup', () => ({ arcadeLaunch: () => ({ setup: {} }) }));

import { arcadeVersusScreen, unmountArcade } from './arcade-versus';
import { tourScreen } from './tour';

const FLAGS = { ...DEFAULT_UI_FLAGS, seed: 7 };
const [A, B, C] = ARCADE_RACES;
let host: HTMLElement;

beforeEach(() => {
  h.boards.length = 0;
  h.fights = 0;
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  unmountArcade();
  document.body.replaceChildren();
});

const submit = (): void => {
  host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
};
const tickBoard = (on: boolean): void => {
  const b = host.querySelector<HTMLInputElement>('#boardToggle');
  if (!b) throw new Error('no Board toggle');
  b.checked = on;
  b.dispatchEvent(new Event('change', { bubbles: true }));
};

describe('Versus start routing', () => {
  const mountVersus = (): void => {
    arcadeVersusScreen({ flags: FLAGS, now: () => 1, navigate: vi.fn(), replays: { add: vi.fn() } }).mount(host);
  };

  it('shows the Board toggle with no URL flag, unticked', () => {
    mountVersus();
    expect(host.querySelector<HTMLInputElement>('#boardToggle')?.checked).toBe(false);
  });

  it('ticked Board starts the Board, not the fight', () => {
    mountVersus();
    tickBoard(true);
    submit();
    expect(h.boards).toEqual([7]);
    expect(host.querySelector('#battle')).not.toBeNull();
    expect(h.fights).toBe(0);
  });

  it('ticked Board starts the Board with no hero picked', () => {
    mountVersus();
    const player = host.querySelector('#arcadePlayer') as HTMLSelectElement;
    player.value = '';
    player.dispatchEvent(new Event('change', { bubbles: true }));
    submit();
    expect(host.querySelector('#battle')).toBeNull();
    tickBoard(true);
    submit();
    expect(h.boards).toEqual([7]);
  });

  it('Escape on the Board goes back to the menu', () => {
    const navigate = vi.fn();
    arcadeVersusScreen({ flags: FLAGS, now: () => 1, navigate, replays: { add: vi.fn() } }).mount(host);
    tickBoard(true);
    submit();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(navigate).toHaveBeenCalledWith('main');
  });

  it('unticked Board starts the normal fight', async () => {
    mountVersus();
    tickBoard(false);
    submit();
    await vi.waitFor(() => {
      expect(host.querySelector('#battle')).not.toBeNull();
    });
    expect(h.boards).toEqual([]);
  });
});

describe('World Tour start routing', () => {
  const mountTour = (): void => {
    tourScreen({
      flags: FLAGS,
      navigate: vi.fn(),
      storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
      randomSeed: () => 99,
    }).mount(host);
  };
  const pick = (): void => {
    for (const [id, v] of [['arcadeHero1', A], ['arcadeHero2', B], ['arcadeHero3', C]] as const) {
      (host.querySelector(`#${id}`) as HTMLSelectElement).value = v ?? '';
    }
    submit();
  };

  it('has no Board toggle: a board run does not use the tour ladder', () => {
    mountTour();
    expect(host.querySelector('#boardToggle')).toBeNull();
    pick();
    expect(h.boards).toEqual([]);
    expect(host.querySelector('#tourStage')).not.toBeNull();
  });
});
