import { afterEach, describe, expect, it, vi } from 'vitest';
import { SimEventKind, type RenderView, type SimEvent } from '@core/index';
import { rollbackPlayOnce } from '../net/withdrawn';
import { Emitter } from '../fx/terrain-view-testkit';
import { mountPoseLayer } from './pose-layer';
import { FakeImage, char, harness, rig } from './pose-layer-test-kit';

const of = (kind: number, extra: Record<string, number> = {}): SimEvent => ({ tick: 5, sourceId: 1, kind, seq: 1, ...extra }) as SimEvent;

/** The layer as the Arena mounts it, fed through the online session's PlayOnce. */
function mounted() {
  vi.stubGlobal('window', {});
  const { scene, images } = rig();
  const events = new Emitter();
  Object.assign(scene, { events });
  const c = char();
  const drawn = new FakeImage();
  const view = {
    tick: 5,
    arcade: () => ({ frozen: false, aim: () => 0, guarding: () => false, stunned: () => false, rooted: () => false, active: () => -1 }),
    forEachCharacter: (visit: (x: typeof c) => void) => { visit(c); },
    forEachProjectile: () => undefined,
  } as unknown as RenderView;
  const feed = mountPoseLayer(scene, view, { peek: () => ({ image: drawn, drawnScale: 1 }) } as never, { peek: () => undefined }, () => ({ reduceMotion: false }));
  const once = rollbackPlayOnce(scene, () => undefined);
  // One drawn frame: only a hero shown on stage has a picture to fall.
  events.emit('postupdate', 16, 16);
  return { c, images, show: (e: SimEvent) => { feed(once.fresh([e])); }, takeBack: (e: SimEvent) => { once.fresh([], [e]); } };
}

describe('pose layer after a rollback takes events back', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('drops the K.O. fall of a hero who did not die', () => {
    const { c, images, show, takeBack } = mounted();
    const died = of(SimEventKind.died, { team: c.team });
    show(died);
    const ghost = images[images.length - 1];
    expect(ghost?.visible).toBe(true);
    takeBack(died);
    expect(ghost?.visible).toBe(false);
  });

  it('ends the wind-up glow of a super that was not cast', () => {
    const h = harness({ arcade: true, vx: 0 });
    h.step(16);
    const cast = of(SimEventKind.superStarted, { caster: 1 });
    h.consume([cast]);
    h.step(16);
    expect(h.layer.state.fx).toBeGreaterThan(0);
    h.layer.withdraw([cast]);
    expect(h.layer.state.fx).toBe(0);
  });
});
