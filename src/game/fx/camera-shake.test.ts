import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { mountShakeScroll } from './camera-shake';
import { readHitFx } from './fx-probe';

type Fn = () => void;

function fake() {
  const handlers = new Map<string, Fn[]>();
  const fx = {
    isRunning: true,
    _offsetX: 6,
    _offsetY: -4,
    preRender: (): void => {
      throw new Error('matrix hook must be disabled');
    },
  };
  const cam = { scrollX: 100, scrollY: 50, zoom: 2, shakeEffect: fx };
  const add = (e: string, f: Fn): void => {
    handlers.set(e, [...(handlers.get(e) ?? []), f]);
  };
  const scene = { cameras: { main: cam }, events: { on: add, once: add, off: (): void => undefined } } as unknown as Phaser.Scene;
  return { scene, fx, cam, emit: (e: string): void => handlers.get(e)?.forEach((f) => { f(); }) };
}

// The fake emits what a real Phaser scene emits around a draw: 'prerender', then 'render' (there is no scene 'postrender').
describe('mountShakeScroll', () => {
  it('disables the matrix hook and shakes the scroll by whole pixels for the render only', () => {
    const { scene, fx, cam, emit } = fake();
    mountShakeScroll(scene);
    expect(() => { fx.preRender(); }).not.toThrow();
    emit('prerender');
    expect(cam.scrollX).toBe(97);
    expect(cam.scrollY).toBe(52);
    emit('render');
    expect(cam.scrollX).toBe(100);
    expect(cam.scrollY).toBe(50);
  });

  it('leaves the scroll alone when no shake is running', () => {
    const { scene, fx, cam, emit } = fake();
    fx.isRunning = false;
    mountShakeScroll(scene);
    emit('prerender');
    emit('render');
    expect(cam.scrollX).toBe(100);
    expect(cam.scrollY).toBe(50);
  });

  it('reports the applied offset to the test probe, and 0 once the shake ends', () => {
    const { scene, fx, emit } = fake();
    mountShakeScroll(scene);
    expect(readHitFx(scene)).toMatchObject({ shakeX: 0, shakeY: 0 });
    emit('prerender');
    emit('render');
    expect(readHitFx(scene)).toMatchObject({ shakeX: 3, shakeY: -2 });
    fx.isRunning = false;
    emit('prerender');
    emit('render');
    expect(readHitFx(scene)).toMatchObject({ shakeX: 0, shakeY: 0 });
  });
});

describe('mountShakeScroll cleanup', () => {
  for (const event of ['shutdown', 'destroy']) {
    it(`removes the render listeners on '${event}'`, () => {
      const l = new Map<string, Array<{ fn: Fn; once: boolean }>>();
      const ev = {
        on: (e: string, fn: Fn) => (l.set(e, [...(l.get(e) ?? []), { fn, once: false }]), ev),
        once: (e: string, fn: Fn) => (l.set(e, [...(l.get(e) ?? []), { fn, once: true }]), ev),
        off: (e: string, fn: Fn) => (l.set(e, (l.get(e) ?? []).filter((x) => x.fn !== fn)), ev),
      };
      const cam = { scrollX: 0, scrollY: 0, zoom: 1, shakeEffect: { isRunning: false, _offsetX: 0, _offsetY: 0, preRender: (): void => undefined } };
      mountShakeScroll({ cameras: { main: cam }, events: ev } as unknown as Phaser.Scene);
      expect(l.get('prerender')).toHaveLength(1);
      for (const x of [...(l.get(event) ?? [])]) x.fn();
      for (const e of ['prerender', 'render', 'shutdown', 'destroy']) expect(l.get(e) ?? [], e).toHaveLength(0);
    });
  }
});
