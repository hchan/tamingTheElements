import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { hazardState, mountHazardView } from './hazard-view';

type Handler = (...a: unknown[]) => void;

function fakeArena(): { arena: Phaser.Scene; emit: (e: string) => void } {
  const handlers = new Map<string, Handler[]>();
  const events: Record<string, unknown> = {};
  const add = (e: string, f: Handler): unknown => { handlers.set(e, [...(handlers.get(e) ?? []), f]); return events; };
  events['on'] = add;
  events['once'] = add;
  events['off'] = (e: string, f: Handler): unknown => { handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)); return events; };
  const gfx: unknown = new Proxy({}, { get: () => () => gfx });
  const arena = { events, add: { graphics: () => gfx }, registry: { get: () => undefined, set: () => undefined } } as unknown as Phaser.Scene;
  return { arena, emit: (e) => { for (const f of [...(handlers.get(e) ?? [])]) f(); } };
}

const idleView = { arcade: () => ({ hazard: [0, 0, 0, 0, 0, 0, 0, 0] }), tick: 0, forEachCharacter: () => undefined } as unknown as RenderView;

describe('hazardState reader', () => {
  it('is undefined before the view mounts', () => {
    expect(hazardState(fakeArena().arena)).toBeUndefined();
  });

  it('reads an empty list once mounted, also after a frame with no live hazard', () => {
    const { arena, emit } = fakeArena();
    mountHazardView(arena, idleView, () => false);
    expect(hazardState(arena)).toEqual([]);
    emit('postupdate');
    expect(hazardState(arena)).toEqual([]);
  });

  it('isolates arenas: mounting one leaves another undefined', () => {
    const a = fakeArena().arena;
    const b = fakeArena().arena;
    mountHazardView(a, idleView, () => false);
    expect(hazardState(a)).toEqual([]);
    expect(hazardState(b)).toBeUndefined();
  });

  it('is undefined again after shutdown and after destroy', () => {
    for (const ev of ['shutdown', 'destroy']) {
      const { arena, emit } = fakeArena();
      mountHazardView(arena, idleView, () => false);
      emit(ev);
      expect(hazardState(arena)).toBeUndefined();
    }
  });
});
