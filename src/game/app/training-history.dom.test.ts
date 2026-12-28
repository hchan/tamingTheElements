// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INPUT_DISPLAY_ID } from './input-display';
import { createTrainingPage } from './training';
import { openArenaTraining } from './training-arena-testkit';

vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

const key = (type: 'keydown' | 'keyup', code: string): void => {
  document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
};

describe('training page input history', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('shows the recent commands you held, newest first, one entry per fight tick', async () => {
    vi.useFakeTimers();
    const t = await openArenaTraining();
    const list = t.page.root.querySelector('#inputList1') as HTMLElement;
    t.play(3);
    key('keydown', 'KeyD');
    t.play(2);
    key('keyup', 'KeyD');
    t.play(1);
    const runs = [...list.querySelectorAll('li')];
    expect(runs[0]?.dataset['cmd']).toBe('0');
    expect(runs[1]?.querySelector('.inputKeys')?.textContent).toBe('→');
    expect(runs[1]?.querySelector('.inputTicks')?.textContent).toBe('×2');
    t.close();
    const before = list.dataset['key'];
    t.play(5);
    expect(list.dataset['key']).toBe(before);
  });

  it('hides and shows the history from the panel toggle', () => {
    const page = createTrainingPage(document, () => ({ run: () => undefined, stop: () => undefined }));
    const chips = page.root.querySelector(`#${INPUT_DISPLAY_ID}`) as HTMLElement;
    // The panel re-renders its buttons on every press, so look the row up each time.
    const btn = (): HTMLElement => page.root.querySelector('[data-row=showInputs]') as HTMLElement;
    expect(chips.hidden).toBe(false);
    btn().click();
    expect(chips.hidden).toBe(true);
    expect(btn().textContent).toBe('Input display: Off');
    btn().click();
    expect(chips.hidden).toBe(false);
    page.dispose();
  });

  it('shows a numpad motion line and hides it with the Inputs toggle', async () => {
    vi.useFakeTimers();
    const t = await openArenaTraining();
    const { page } = t;
    const line = page.root.querySelector('.trainingMotion') as HTMLElement;
    for (const codes of [['KeyS'], ['KeyS', 'KeyD'], ['KeyD']]) {
      for (const c of ['KeyS', 'KeyD']) key('keyup', c);
      for (const c of codes) key('keydown', c);
      t.play(2);
    }
    expect(line.textContent).toBe('Motion: 2 3 6');
    (page.root.querySelector('[data-row=showInputs]') as HTMLElement).click();
    expect(line.hidden).toBe(true);
    t.close();
  });
});
