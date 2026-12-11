import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RenderView } from '@core/index';
import { TIP_LONG_PRESS_MS } from './action-bar';
import { ActionBarView } from './action-bar-view';

type Handler = (...a: unknown[]) => void;
const DOC_EVENTS = ['pointermove', 'pointerout', 'pointerdown', 'pointerup', 'pointercancel', 'focusin', 'focusout'];

/** A game object that swallows every call and returns itself, so the constructor and destroy() run without Phaser. */
function sink(): object {
  const o: object = new Proxy(() => undefined, { get: (_t, k) => (k === 'then' ? undefined : () => o) });
  return o;
}

function rig(mirror: boolean) {
  const on: [string, Handler][] = [];
  const off: [string, Handler][] = [];
  const scene = {
    add: { graphics: sink, image: sink, text: sink },
    input: { on: (e: string, f: Handler) => on.push([e, f]), off: (e: string, f: Handler) => off.push([e, f]) },
  } as unknown as Phaser.Scene;
  const view = { actionBar: () => undefined, arcade: () => undefined } as unknown as RenderView;
  const added = vi.spyOn(document, 'addEventListener');
  const removed = vi.spyOn(document, 'removeEventListener');
  const v = new ActionBarView(scene, view, () => undefined, 0, undefined, false, undefined, mirror);
  return { v, on, off, added, removed };
}

const manualOf = (v: ActionBarView): unknown => (v as unknown as { manual: unknown }).manual;

describe('ActionBarView listeners', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('destroy removes every scene input handler and every capture-phase document listener it added', () => {
    const r = rig(false);
    expect(r.on.map(([e]) => e)).toEqual(['pointerdown', 'pointermove']);
    expect(r.added.mock.calls.map((c) => c[0])).toEqual(DOC_EVENTS);
    r.v.destroy();
    expect(r.off).toEqual(r.on);
    expect(r.removed.mock.calls.map((c) => [c[0], c[1], c[2]])).toEqual(r.added.mock.calls.map((c) => [c[0], c[1], true]));
    expect(r.added.mock.calls.every((c) => c[2] === true)).toBe(true);
  });

  it('destroy cancels a pending long press so no tip appears afterwards', () => {
    vi.useFakeTimers();
    const r = rig(false);
    const el = document.createElement('div');
    el.id = 'arcadeX';
    document.body.append(el);
    const down = new Event('pointerdown', { bubbles: true });
    Object.defineProperty(down, 'pointerType', { value: 'touch' });
    el.dispatchEvent(down);
    expect(vi.getTimerCount()).toBe(1);
    r.v.destroy();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(TIP_LONG_PRESS_MS + 100);
    expect(manualOf(r.v)).toBeNull();
  });

  it('a long press does set the tip target when the view is alive (the timer test above is not vacuous)', () => {
    vi.useFakeTimers();
    const r = rig(false);
    const el = document.createElement('div');
    el.id = 'arcadeX';
    document.body.append(el);
    const down = new Event('pointerdown', { bubbles: true });
    Object.defineProperty(down, 'pointerType', { value: 'touch' });
    el.dispatchEvent(down);
    vi.advanceTimersByTime(TIP_LONG_PRESS_MS + 100);
    expect(manualOf(r.v)).toEqual({ touch: 'X' });
    r.v.destroy();
  });

  it('the mirror view adds no listeners', () => {
    const r = rig(true);
    expect(r.on).toEqual([]);
    expect(r.added).not.toHaveBeenCalled();
    r.v.destroy();
    expect(r.off).toEqual([]);
    expect(r.removed).not.toHaveBeenCalled();
  });
});
