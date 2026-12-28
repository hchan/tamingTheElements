// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Scenes = { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } };
  const Input = { Events: { POINTER_DOWN: 'pointerdown' } };
  return { default: { Scene, Scenes, Input }, Scene, Scenes, Input };
});
vi.mock('../boot/viewport', () => ({ LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720, crisp: (_s: unknown, style: unknown) => style, fitScene: () => undefined, phoneBoost: () => 1 }));
vi.mock('./scene-wipe', () => ({ playSceneWipe: () => undefined }));

import type { CinematicScript } from '../cinematics/runner';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { padClaimed } from '../platform/input/pad-owner';
import { Cinematic } from './Cinematic';

/** A gamepad player reads the story page by page with A and leaves it with B (Help, Watch the story). */
const PAGES: CinematicScript = [
  { kind: 'caption', text: 'Page one\n\n[Press any key to continue]' },
  { kind: 'waitKey' },
  { kind: 'caption', text: 'Page two\n\n[Press any key to continue]' },
  { kind: 'waitKey' },
];
const A = 0;
const B = 1;

const buttons = [false, false];
let connected = true;
let off: (() => void) | undefined;

function play(): { texts: string[]; ended: boolean[]; frame: () => void; press: (b: number) => void } {
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [connected ? { index: 0, connected: true, axes: [0, 0], buttons: buttons.map((pressed) => ({ pressed })) } : null],
  });
  const texts: string[] = [];
  const ended: boolean[] = [];
  const text = (first: string): Record<string, unknown> => {
    if (first !== '') texts.push(first);
    const t: Record<string, unknown> = { setText: (s: string) => { if (s !== '') texts.push(s); return t; } };
    for (const k of ['setOrigin', 'setDepth', 'setInteractive', 'on']) t[k] = () => t;
    return t;
  };
  const handlers = new Map<string, () => void>();
  const scene = Object.assign(new Cinematic(), {
    add: { text: (_x: number, _y: number, s: string) => text(s) },
    cameras: { main: {} },
    scale: { displaySize: { width: 1280 } },
    events: { once: (e: string, fn: () => void) => { handlers.set(e, fn); }, off: () => undefined },
    tweens: { killAll: () => undefined, add: () => undefined },
    textures: { exists: () => false },
    scene: { stop: () => undefined },
  });
  scene.init({ script: PAGES, onEnd: (skipped) => { ended.push(skipped); } });
  scene.create();
  off = () => { handlers.get('shutdown')?.(); };
  const frame = (): void => { scene.update(0, 16); };
  const press = (b: number): void => {
    buttons[b] = true;
    frame();
    buttons[b] = false;
    frame();
  };
  frame();
  return { texts, ended, frame, press };
}

afterEach(() => {
  off?.();
  off = undefined;
  buttons.fill(false);
  connected = true;
  resetPadUsed();
});

describe('the story with a gamepad', () => {
  it('turns a page on each A and ends after the last', () => {
    const s = play();
    s.press(A);
    expect(s.texts.join('|')).toContain('Page two');
    expect(s.ended).toEqual([]);
    s.press(A);
    expect(s.ended).toEqual([false]);
  });

  it('skips on B', () => {
    const s = play();
    s.press(B);
    expect(s.ended).toEqual([true]);
  });

  it('ignores a button still held from the screen before', () => {
    buttons[A] = true;
    const s = play();
    buttons[A] = false;
    s.frame();
    expect(s.texts.join('|')).not.toContain('Page two');
  });

  it('keeps the menu pad out while it plays and gives it back at the end', () => {
    const s = play();
    expect(padClaimed()).toBe(true);
    s.press(B);
    expect(padClaimed()).toBe(false);
  });

  it('names A and B to a gamepad player, and keys to a keyboard player', () => {
    notePadUsed();
    const pad = play().texts.join('|');
    expect(pad).toContain('[Press A to continue, B to skip]');
    expect(pad).toContain('Skip (B)');
    off?.();
    resetPadUsed();
    const keys = play().texts.join('|');
    expect(keys).toContain('[Press any key to continue]');
    expect(keys).not.toContain('Skip (B)');
  });
});
