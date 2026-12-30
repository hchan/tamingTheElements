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
import { noteDevice, notePadUsed, resetPadUsed } from '../platform/input/pad-used';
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
/** A second device the computer lists, idle. */
let spare = false;
let off: (() => void) | undefined;

/** One text object the scene made: its style, and whether it is on screen with what words. */
interface Words { readonly style: { color?: string; backgroundColor?: string }; value: string; visible: boolean }

function play(script: CinematicScript = PAGES): { texts: string[]; made: Words[]; ended: boolean[]; frame: () => void; press: (b: number) => void; click: (button: number) => void; page: (button: number) => void } {
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [
      connected ? { index: 0, connected: true, axes: [0, 0], buttons: buttons.map((pressed) => ({ pressed })) } : null,
      ...(spare ? [{ index: 1, connected: true, axes: [0, 0], buttons: [{ pressed: false }, { pressed: false }] }] : []),
    ],
  });
  const texts: string[] = [];
  const ended: boolean[] = [];
  const made: Words[] = [];
  const text = (first: string, style: Words['style']): Record<string, unknown> => {
    if (first !== '') texts.push(first);
    const words: Words = { style, value: first, visible: true };
    made.push(words);
    const t: Record<string, unknown> = {
      setText: (s: string) => { if (s !== '') texts.push(s); words.value = s; return t; },
      setVisible: (v: boolean) => { words.visible = v; return t; },
    };
    for (const k of ['setOrigin', 'setDepth', 'setInteractive']) t[k] = () => t;
    // The only text that listens is the Skip button.
    t['on'] = (_e: string, fn: (p: { button: number }) => void) => { clicks.push(fn); return t; };
    return t;
  };
  const handlers = new Map<string, () => void>();
  const clicks: ((p: { button: number }) => void)[] = [];
  // The scene's own pointer input: Phaser hands it every press on the canvas, with what was under the pointer.
  let onScene: ((p: { button: number }, over: readonly unknown[]) => void) | undefined;
  const scene = Object.assign(new Cinematic(), {
    input: { on: (_e: string, fn: NonNullable<typeof onScene>) => { onScene = fn; }, off: () => { onScene = undefined; } },
    add: { text: (_x: number, _y: number, s: string, style: Words['style']) => text(s, style) },
    cameras: { main: {} },
    scale: { displaySize: { width: 1280 } },
    events: { once: (e: string, fn: () => void) => { handlers.set(e, fn); }, off: () => undefined },
    tweens: { killAll: () => undefined, add: () => undefined },
    textures: { exists: () => false },
    scene: { stop: () => undefined },
  });
  scene.init({ script, onEnd: (skipped) => { ended.push(skipped); } });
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
  // A press on the Skip button reaches the button first, then the scene; one on the page reaches the scene only.
  const click = (button: number): void => { for (const fn of clicks) fn({ button }); onScene?.({ button }, ['skip']); frame(); };
  const page = (button: number): void => { onScene?.({ button }, []); frame(); };
  return { texts, made, ended, frame, press, click, page };
}

afterEach(() => {
  off?.();
  off = undefined;
  buttons.fill(false);
  connected = true;
  spare = false;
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

  it.each([['A', A], ['B', B]])('does nothing when the pad is pulled out with %s held and a second one is listed', (_name, button) => {
    spare = true;
    const s = play();
    buttons[button] = true;
    s.frame();
    connected = false;
    s.frame();
    s.frame();
    expect(s.texts.join('|')).not.toContain('Page two');
    expect(s.ended).toEqual([]);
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

describe('a pad first pressed during the story', () => {
  it('renames Skip and the page already up', () => {
    const s = play();
    const [, caption, skip] = s.made;
    expect([caption?.value, skip?.value]).toEqual(['Page one\n\n[Press any key to continue]', 'Skip (Enter)']);
    notePadUsed();
    expect([caption?.value, skip?.value]).toEqual(['Page one\n\n[Press A to continue, B to skip]', 'Skip (B)']);
  });

  it('names keys again on a key press, and the pad again on A', () => {
    notePadUsed();
    const s = play([...PAGES, ...PAGES]);
    const [, caption, skip] = s.made;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    s.frame();
    expect([caption?.value, skip?.value]).toEqual(['Page two\n\n[Press any key to continue]', 'Skip (Enter)']);
    s.press(A);
    expect([caption?.value, skip?.value]).toEqual(['Page one\n\n[Press A to continue, B to skip]', 'Skip (B)']);
  });

  it('names the pad on A to a player who came with the keyboard', () => {
    notePadUsed();
    noteDevice('keys');
    const s = play([...PAGES, ...PAGES]);
    const [, caption, skip] = s.made;
    expect(skip?.value).toBe('Skip (Enter)');
    s.press(A);
    expect([caption?.value, skip?.value]).toEqual(['Page two\n\n[Press A to continue, B to skip]', 'Skip (B)']);
  });

  it('is not listened for once the story has gone', () => {
    const s = play();
    off?.();
    off = undefined;
    notePadUsed();
    expect(s.texts.join('|')).not.toContain('Skip (B)');
  });
});

/** Relative luminance and contrast as WCAG defines them. */
const luminance = (rgb: readonly number[]): number =>
  rgb.map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * ([0.2126, 0.7152, 0.0722][i] ?? 0), 0);
const channels = (hex: string): number[] => [1, 3, 5, 7].map((i) => parseInt(hex.slice(i, i + 2) || 'ff', 16));
/** Contrast of the words over their plate, the plate lying on a pure white picture (brighter than any page). */
function contrastOnWhite({ color = '#ffffff', backgroundColor = '#00000000' }: Words['style']): number {
  const [r = 0, g = 0, b = 0, a = 0] = channels(backgroundColor);
  const under = [r, g, b].map((c) => (c * a) / 255 + 255 * (1 - a / 255));
  const [hi, lo] = [luminance(channels(color).slice(0, 3)), luminance(under)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

describe('the story words over a bright picture', () => {
  const PAGE: CinematicScript = [{ kind: 'header', text: 'Call of the Tamer', ms: 100 }, { kind: 'caption', text: 'Words' }, { kind: 'waitKey' }];

  it('every line of words has a dark plate that keeps 4.5 to 1 even over white', () => {
    const s = play(PAGE);
    expect(s.made).toHaveLength(3); // header, caption, Skip
    for (const w of s.made) expect(contrastOnWhite(w.style)).toBeGreaterThanOrEqual(4.5);
  });

  it('shows no empty plate', () => {
    const s = play(PAGE);
    const [header, caption] = s.made;
    expect([header?.visible, caption?.visible]).toEqual([true, false]);
    for (let i = 0; i < 20; i++) s.frame();
    expect([header?.visible, caption?.visible]).toEqual([false, true]);
  });
});

describe('the story with a keyboard', () => {
  it('the Skip button says that Enter skips, because the page says any key continues', () => {
    const s = play();
    expect(s.texts).toContain('Skip (Enter)');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
    expect(s.ended).toEqual([true]);
  });
});

describe('the Skip button and the mouse', () => {
  it('a right or middle click does not skip the story; a left click does', () => {
    const s = play();
    s.click(2);
    s.click(1);
    expect(s.ended).toEqual([]);
    s.click(0);
    expect(s.ended).toEqual([true]);
  });
});

describe('a story page and the mouse', () => {
  it('a left click turns one page, as any key does', () => {
    const s = play();
    s.page(0);
    expect(s.texts.join('|')).toContain('Page two');
    expect(s.ended).toEqual([]);
    s.page(0);
    expect(s.ended).toEqual([false]);
  });

  it('a right or middle click turns nothing', () => {
    const s = play();
    s.page(2);
    s.page(1);
    expect(s.texts.join('|')).not.toContain('Page two');
    expect(s.ended).toEqual([]);
  });

  it('a click on the Skip button skips the story and turns no page first', () => {
    const s = play();
    s.click(0);
    expect(s.ended).toEqual([true]);
    expect(s.texts.join('|')).not.toContain('Page two');
  });

  it('a right click on the Skip button does nothing at all', () => {
    const s = play();
    s.click(2);
    expect(s.ended).toEqual([]);
    expect(s.texts.join('|')).not.toContain('Page two');
  });
});

/** "The graphics stopped." (boot/game-guard) covers the story: its keys are the notice's, and nothing unseen may move on. */
describe('the story under the graphics notice', () => {
  it('leaves Enter to the notice and turns no page unseen', () => {
    const s = play();
    const notice = document.createElement('div');
    notice.dataset['padCover'] = '';
    document.body.append(notice);
    const enter = new KeyboardEvent('keydown', { code: 'Enter', cancelable: true });
    window.dispatchEvent(enter);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    notice.remove();
    expect(enter.defaultPrevented).toBe(false); // the focused Reload page button still gets it
    expect(s.ended).toEqual([]);
    expect(s.texts.join('|')).not.toContain('Page two');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    expect(s.texts.join('|')).toContain('Page two');
  });
});
