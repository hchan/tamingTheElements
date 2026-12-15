import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { EventFx } from './event-fx';
import { recorder } from './event-fx-test-helpers';

const superStart = (tick: number, caster: number, chained?: number): SimEvent =>
  ({ tick, sourceId: caster, kind: SimEventKind.superStarted, seq: 1, caster, superId: 1, ...(chained === undefined ? {} : { chained }) });
const round = (tick: number): SimEvent => ({ tick, sourceId: 0, kind: SimEventKind.roundStarted, seq: 1 });

function harness(teamOf: (id: number) => number = (id) => (id < 10 ? 0 : 1)) {
  const r = recorder();
  const banners: string[] = [];
  const fx = new EventFx({ ...r.sink, banner: (t: string) => banners.push(t) }, { reducedMotion: () => false, arcade: true, teamOf });
  return { fx, banners };
}

describe('hyper chain banner (dormant until chained superStarted exists)', () => {
  it('shows nothing for a plain super', () => {
    const { fx, banners } = harness();
    fx.consume([superStart(1, 1)]);
    expect(banners).toEqual([]);
  });

  it('counts HYPER x2, x3 on a two-hero chain and TEAM HYPER on three distinct heroes', () => {
    const { fx, banners } = harness();
    fx.consume([superStart(1, 1), superStart(60, 2, 1), superStart(120, 3, 1)]);
    expect(banners).toEqual(['HYPER x2', 'TEAM HYPER']);
    const b = harness();
    b.fx.consume([superStart(1, 1), superStart(60, 2, 1), superStart(120, 1, 1)]);
    expect(b.banners).toEqual(['HYPER x2', 'HYPER x3']);
  });

  it('resets on an unchained super and on round start, and counts per team', () => {
    const { fx, banners } = harness();
    fx.consume([superStart(1, 1), superStart(60, 2, 1), superStart(200, 1), superStart(260, 2, 1)]);
    fx.consume([superStart(300, 11), superStart(360, 12, 1), round(400), superStart(500, 1), superStart(560, 2, 1)]);
    expect(banners).toEqual(['HYPER x2', 'HYPER x2', 'HYPER x2', 'HYPER x2']);
  });
});
