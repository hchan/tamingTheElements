import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EntityFlag, type RenderCharacter, type RenderView } from '@core/index';
import type Phaser from 'phaser';
import { mountWindupCue, windupLook } from './tour-windup';
import { WINDUP_TICKS } from './tour-match';

/** A scene stub: one graphics object that records its calls, and a tiny event emitter. */
function fakeScene(): { scene: Phaser.Scene; g: Record<string, unknown>; emit: (e: string) => void; count: () => number } {
  const listeners = new Map<string, Set<() => void>>();
  const g: Record<string, unknown> = { visible: true, destroyed: false };
  const chain: Record<string, unknown> = new Proxy(g, {
    get: (target, key: string) => {
      if (key in target) return target[key];
      if (key === 'setVisible') return (v: boolean) => ((target['visible'] = v), chain);
      if (key === 'destroy') return () => { target['destroyed'] = true; };
      return () => chain;
    },
  });
  const events = {
    on: (e: string, f: () => void) => {
      const set = listeners.get(e) ?? new Set();
      set.add(f);
      listeners.set(e, set);
      return events;
    },
    once: (e: string, f: () => void) => events.on(e, f),
    off: (e: string, f: () => void) => {
      listeners.get(e)?.delete(f);
      return events;
    },
  };
  const scene = { add: { graphics: () => chain }, events } as unknown as Phaser.Scene;
  const emit = (e: string): void => {
    for (const f of [...(listeners.get(e) ?? [])]) f();
  };
  const count = (): number => [...listeners.values()].reduce((n, s) => n + s.size, 0);
  return { scene, g, emit, count };
}

function fakeView(chars: Partial<RenderCharacter>[]): RenderView {
  return {
    forEachCharacter: (visit: (c: RenderCharacter) => void) => {
      for (const c of chars) visit({ team: 0, flags: EntityFlag.alive, x: 500, y: 300, px: 500, py: 300, w: 80, h: 80, ...c } as RenderCharacter);
    },
  } as unknown as RenderView;
}

type Hook = { windup?: { visible: boolean; radius: number; alpha: number } };
const hook = (): Hook => (window as unknown as { __TTE__: Hook }).__TTE__;

function mount(chars: Partial<RenderCharacter>[], left: { v: number }, onStart?: () => void) {
  const s = fakeScene();
  mountWindupCue(s.scene, fakeView(chars), () => 1, () => left.v, () => false, onStart);
  return s;
}

describe('mountWindupCue', () => {
  beforeEach(() => {
    (window as unknown as { __TTE__: Hook }).__TTE__ = {};
  });

  it('calls onStart once when the wind-up begins, not again while it runs', () => {
    const left = { v: 0 };
    const onStart = vi.fn();
    const { emit } = mount([{ team: 1 }], left, onStart);
    emit('postupdate');
    expect(onStart).not.toHaveBeenCalled();
    left.v = WINDUP_TICKS;
    emit('postupdate');
    left.v = WINDUP_TICKS - 1;
    emit('postupdate');
    emit('postupdate');
    expect(onStart).toHaveBeenCalledTimes(1);
    left.v = 0;
    emit('postupdate');
    left.v = WINDUP_TICKS;
    emit('postupdate');
    expect(onStart).toHaveBeenCalledTimes(2); // a new wind-up is a new cue
  });

  it('shows the ring around a live team-1 foe with the windupLook radius', () => {
    const left = { v: 20 };
    const { g, emit } = mount([{ team: 0 }, { team: 1 }], left);
    emit('postupdate');
    expect(g['visible']).toBe(true);
    expect(hook().windup).toEqual({ visible: true, ...windupLook(20) });
  });

  it('is hidden with only team 0, or a benched or dead foe', () => {
    for (const chars of [[{ team: 0 }], [{ team: 1, flags: EntityFlag.alive | EntityFlag.benched }], [{ team: 1, flags: EntityFlag.dead }]]) {
      const { g, emit } = mount(chars, { v: 20 });
      emit('postupdate');
      expect(g['visible']).toBe(false);
      expect(hook().windup?.visible).toBe(false);
    }
  });

  it('is hidden when no wind-up is left', () => {
    const { g, emit } = mount([{ team: 1 }], { v: 0 });
    emit('postupdate');
    expect(g['visible']).toBe(false);
    expect(hook().windup).toEqual({ visible: false, radius: 0, alpha: 0 });
  });

  it('destroys the graphics and drops every listener on shutdown', () => {
    const { g, emit, count } = mount([{ team: 1 }], { v: 20 });
    expect(count()).toBeGreaterThan(0);
    emit('shutdown');
    expect(g['destroyed']).toBe(true);
    expect(count()).toBe(0);
  });
});
