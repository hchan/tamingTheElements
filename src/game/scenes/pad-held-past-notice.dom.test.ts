// @vitest-environment happy-dom
/**
 * "The graphics stopped." (boot/game-guard) stops the frames, so the story and the Board never see the pad under it. A button
 * that went down or up under the notice must not count once the picture is back.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Scenes = { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } };
  const Input = { Events: { POINTER_DOWN: 'pointerdown' } };
  return { default: { Scene, Scenes, Input }, Scene, Scenes, Input };
});
vi.mock('../boot/viewport', () => ({ LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720, crisp: (_s: unknown, style: unknown) => style, fitScene: () => undefined, phoneBoost: () => 1, resolutionOf: () => 1 }));
vi.mock('./scene-wipe', () => ({ playSceneWipe: () => undefined }));

import { newBoardRun } from '../app/board-run';
import { guardGame, type GuardedGame } from '../boot/game-guard';
import { resetPadUsed } from '../platform/input/pad-used';
import { make } from './board-scene-testkit';
import { Cinematic } from './Cinematic';

const A = 0;
const B = 1;
const START = 9;

const buttons = Array.from({ length: 17 }, () => false);
const hold = (b: number, on: boolean): void => { buttons[b] = on; };
const cleanups: (() => void)[] = [];

Object.defineProperty(navigator, 'getGamepads', {
  configurable: true,
  value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: buttons.map((pressed) => ({ pressed })) }],
});

/** The real guard around one scene's frames. */
function guarded(update: () => void): { frame: () => void; lose: () => void; restore: () => void } {
  const canvas = document.createElement('canvas');
  const host = document.createElement('div');
  document.body.append(host);
  const fns = new Map<string, () => void>();
  const game: GuardedGame = {
    step: update,
    canvas,
    events: { once: (e, fn) => fns.set(e, fn), emit: (e) => fns.get(e)?.() },
    loop: { stop: () => undefined },
    destroy: () => undefined,
  };
  guardGame(game, host, { online: false, loading: false });
  game.events.emit('ready');
  cleanups.push(() => { game.events.emit('destroy'); host.remove(); });
  let time = 0;
  return {
    frame: () => { time += 16; game.step(time, 16); },
    lose: () => { canvas.dispatchEvent(new Event('webglcontextlost')); },
    restore: () => { canvas.dispatchEvent(new Event('webglcontextrestored')); },
  };
}

function story() {
  const said: string[] = [];
  const ended: boolean[] = [];
  const text = (): Record<string, unknown> => {
    const t: Record<string, unknown> = { setText: (s: string) => { said.push(s); return t; } };
    for (const k of ['setVisible', 'setOrigin', 'setDepth', 'setInteractive', 'on']) t[k] = () => t;
    return t;
  };
  const handlers = new Map<string, () => void>();
  const scene = Object.assign(new Cinematic(), {
    input: { on: () => undefined, off: () => undefined },
    add: { text },
    cameras: { main: {} },
    scale: { displaySize: { width: 1280 } },
    events: { once: (e: string, fn: () => void) => { handlers.set(e, fn); }, off: () => undefined },
    tweens: { killAll: () => undefined, add: () => undefined },
    textures: { exists: () => false },
    scene: { stop: () => undefined },
  });
  scene.init({
    script: [{ kind: 'caption', text: 'Page one' }, { kind: 'waitKey' }, { kind: 'caption', text: 'Page two' }, { kind: 'waitKey' }],
    onEnd: (skipped) => { ended.push(skipped); },
  });
  scene.create();
  cleanups.push(() => { handlers.get('shutdown')?.(); });
  const g = guarded(() => { scene.update(0, 16); });
  g.frame();
  return { ...g, moved: () => said.includes('Page two') || ended.length > 0 };
}

function board() {
  const { scene } = make();
  const leave = vi.fn();
  scene.leave = leave;
  const run = newBoardRun(1);
  scene.create(run);
  cleanups.push(() => { scene.shutdown(); });
  let time = 0;
  const g = guarded(() => { time += 16; scene.update(time); });
  g.frame();
  const cursor = () => (scene as unknown as { model: { cursor: { x: number; y: number; selected: number } } }).model.cursor;
  const own = run.state.pieces.find((p) => p.side === run.state.turn);
  if (!own) throw new Error('no piece');
  Object.assign(cursor(), { x: own.x, y: own.y });
  return { ...g, leave, selected: () => cursor().selected !== -1 };
}

afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  buttons.fill(false);
  resetPadUsed();
});

describe.each([['A', A], ['B', B]])('the story after the graphics notice, button %s', (_name, button) => {
  it('turns nothing for one pressed under the notice and held on past it', () => {
    const s = story();
    s.lose();
    hold(button, true);
    s.frame();
    s.restore();
    s.frame();
    hold(button, false);
    s.frame();
    expect(s.moved()).toBe(false);
  });

  it('turns nothing for one held from before the notice and let go under it', () => {
    const s = story();
    hold(button, true);
    s.frame();
    s.lose();
    hold(button, false);
    s.frame();
    s.restore();
    s.frame();
    expect(s.moved()).toBe(false);
  });

  it('takes a fresh press after the notice', () => {
    const s = story();
    s.lose();
    s.restore();
    s.frame();
    hold(button, true);
    s.frame();
    hold(button, false);
    s.frame();
    expect(s.moved()).toBe(true);
  });
});

describe('the Board after the graphics notice', () => {
  const past = (b: ReturnType<typeof board>, button: number): void => {
    b.lose();
    hold(button, true);
    b.frame();
    b.restore();
    b.frame();
    b.frame();
  };

  it('picks no piece for an A held on past it, and takes the next press', () => {
    const b = board();
    past(b, A);
    expect(b.selected()).toBe(false);
    hold(A, false);
    b.frame();
    hold(A, true);
    b.frame();
    expect(b.selected()).toBe(true);
  });

  it('does not leave for a Start held on past it', () => {
    const b = board();
    past(b, START);
    expect(b.leave).not.toHaveBeenCalled();
  });
});
