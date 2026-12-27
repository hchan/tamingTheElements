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
  Object.assign(scene, { events: new Emitter() });
  const c = char();
  const drawn = new FakeImage();
  const feed = mountPoseLayer(scene, { tick: 5, arcade: () => ({}) } as unknown as RenderView,
    { peek: () => ({ image: drawn }) } as never, { peek: () => undefined }, () => ({ reduceMotion: false }));
  const once = rollbackPlayOnce(scene, () => undefined);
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
