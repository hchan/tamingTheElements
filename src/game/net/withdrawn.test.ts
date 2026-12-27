import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { SimEventKind, type SimEvent } from '@core/index';
import { EventFx } from '../fx/event-fx';
import arenaSource from '../scenes/Arena.ts?raw';
import { recorder } from '../fx/event-fx-test-helpers';
import { Emitter } from '../fx/terrain-view-testkit';
import { onWithdrawn, rollbackPlayOnce } from './withdrawn';

/** `hitStop.cause` values (src/core/data/arcade.ts HitStopCause). */
const SUPER = 2;
const KO = 3;
const of = (kind: number, seq: number, extra: Record<string, number> = {}, tick = 100): SimEvent => ({ tick, sourceId: 1, kind, seq, ...extra }) as SimEvent;

function harness() {
  const events = new Emitter();
  const scene = { events } as unknown as Phaser.Scene;
  const r = recorder();
  const undo = { cancelSuper: vi.fn(), cancelKo: vi.fn(), cancelBanner: vi.fn(), banner: vi.fn<(t: string) => void>() };
  const fx = new EventFx({ ...r.sink, ...undo }, { reducedMotion: () => false, arcade: true, teamOf: () => 0 });
  const once = rollbackPlayOnce(scene, () => fx);
  const feed = (list: SimEvent[], retracted: SimEvent[] = []): void => { fx.consume(once.fresh(list, retracted)); };
  return { scene, r, undo, feed };
}

describe('an event a rollback takes back after it was shown', () => {
  it('stops the super cut-in, and plays it again if the super returns', () => {
    const { r, undo, feed } = harness();
    const cast = [of(SimEventKind.superStarted, 1, { caster: 1 }), of(SimEventKind.hitStop, 2, { cause: SUPER, ticks: 16 })];
    feed(cast);
    feed([], cast);
    expect(undo.cancelSuper).toHaveBeenCalledTimes(1);
    expect(undo.cancelKo).not.toHaveBeenCalled();
    feed(cast);
    expect(r.log.filter((l) => l.startsWith('super'))).toHaveLength(2);
  });

  it('stops the K.O. wash and camera punch', () => {
    const { undo, feed } = harness();
    const ko = [of(SimEventKind.hitStop, 2, { cause: KO, ticks: 16 })];
    feed(ko);
    feed([], ko);
    expect(undo.cancelKo).toHaveBeenCalledTimes(1);
    expect(undo.cancelSuper).not.toHaveBeenCalled();
  });

  it('takes a HYPER call down and steps the chain back', () => {
    const { undo, feed } = harness();
    feed([of(SimEventKind.superStarted, 1, { caster: 1 }, 10)]);
    const chained = of(SimEventKind.superStarted, 1, { caster: 2, chained: 1 }, 60);
    feed([chained]);
    feed([], [chained]);
    expect(undo.cancelBanner).toHaveBeenCalledTimes(1);
    feed([of(SimEventKind.superStarted, 1, { caster: 3, chained: 1 }, 61)]);
    expect(undo.banner.mock.calls.map(([t]) => t)).toEqual(['HYPER x2', 'HYPER x2']);
  });

  it('is told to each view of the scene until the view unsubscribes', () => {
    const { scene, feed } = harness();
    const seen = vi.fn();
    const off = onWithdrawn(scene, seen);
    const died = [of(SimEventKind.died, 1, { team: 0 })];
    feed(died);
    feed([], died);
    expect(seen).toHaveBeenCalledExactlyOnceWith(died);
    off();
    feed(died);
    feed([], died);
    expect(seen).toHaveBeenCalledTimes(1);
  });
});

describe('the Arena wiring', () => {
  it('builds the online PlayOnce that reports what it takes back to the hit effects', () => {
    expect(arenaSource).toContain('this.playOnce = rollbackPlayOnce(this, () => this.fx);');
  });
});
