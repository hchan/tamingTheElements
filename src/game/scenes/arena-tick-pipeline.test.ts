import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SimEvent } from '@core/index';

const order: string[] = [];
const got: Record<string, unknown[]> = {};
const rec = (name: string, ...args: unknown[]): void => {
  order.push(name);
  got[name] = args;
};

vi.mock('./arena-feeds', () => ({
  feedCleanse: (_v: unknown, events: unknown, sound: unknown, _fx: unknown, _notice: unknown, side: unknown) => { rec('cleanse', events, sound, side); },
  playCasts: (casts: unknown) => { rec('casts', casts); },
  announceEvents: (_a: unknown, _w: unknown, events: unknown, side: unknown, localTwo: unknown) => { rec('announce', events, side, localTwo); },
  feedCcDr: (_t: unknown, events: unknown) => { rec('ccDr', events); },
  feedMotion: (_m: unknown, events: unknown) => { rec('motion', events); },
}));
vi.mock('../hud/bench-support-wiring', () => ({ BenchSupportStep: class { feed(_f: unknown, _v: unknown, events: unknown): void { rec('benchSupport', events); } } }));
vi.mock('../audio/cast-sounds', () => ({ CastDetector: class { readonly kind = 'cast'; } }));

import { LIVE_TICK, REPLAY_TICK, TickPipeline, type TickPipelineHost } from './arena-tick-pipeline';

const LIVE = ['fx', 'cleanse', 'audio', 'casts', 'announce', 'rounds', 'terrain', 'poses', 'ccFeed', 'gemFx', 'trapFx', 'ccDr', 'motion', 'benchSupport'];
const REPLAY = ['fx', 'cleanse', 'rounds', 'terrain', 'poses', 'ccFeed', 'gemFx', 'trapFx', 'ccDr', 'motion', 'benchSupport'];

function sink(name: string): (events: readonly SimEvent[]) => void {
  return (events) => { rec(name, events); };
}

function makeHost(over: Partial<Record<keyof TickPipelineHost, unknown>> = {}): TickPipelineHost {
  const audio = { audio: { consume: sink('audio') } };
  const base = {
    view: () => undefined, world: () => undefined, fx: () => ({ consume: sink('fx') }), cleanseFx: () => undefined, swapNotice: () => undefined,
    audio: () => audio, announcer: () => undefined, rounds: () => sink('rounds'), terrain: () => sink('terrain'), poses: () => sink('poses'),
    ccFeed: () => sink('ccFeed'), gemFx: () => sink('gemFx'), trapFx: () => sink('trapFx'), ccDr: () => undefined, motion: () => undefined, benchSupport: () => undefined,
  };
  return { ...base, ...over } as unknown as TickPipelineHost;
}

beforeEach(() => {
  order.length = 0;
  for (const k of Object.keys(got)) Reflect.deleteProperty(got, k);
});

describe('TickPipeline', () => {
  it('runs the live fan-out in the fixed order, even for an empty tick', () => {
    new TickPipeline(makeHost()).consume([], LIVE_TICK);
    expect(order).toEqual(LIVE);
  });

  it('replay skips audio, casts and announce and passes sound=false to cleanse', () => {
    new TickPipeline(makeHost()).consume([], REPLAY_TICK);
    expect(order).toEqual(REPLAY);
    expect(got.cleanse?.[1]).toBe(false);
  });

  it('passes the host side to the cleanse feed (default 0, guest 1) so a team-1 tag-in clears the notice', () => {
    new TickPipeline(makeHost()).consume([], LIVE_TICK);
    expect(got.cleanse?.[2]).toBe(0);
    new TickPipeline(makeHost({ side: () => 1 })).consume([], LIVE_TICK);
    expect(got.cleanse?.[2]).toBe(1);
  });

  it('side 1: the audio hears the match from its side (winner swapped) and the announcer gets the side', () => {
    const events = [{ tick: 1, sourceId: 0, seq: 0, kind: 0, winner: 1 }] as unknown as SimEvent[];
    new TickPipeline(makeHost({ side: () => 1 })).consume(events, LIVE_TICK);
    expect((got.audio?.[0] as SimEvent[])[0]?.['winner']).toBe(0);
    expect(got.announce).toEqual([events, 1, false]);
    expect(got.rounds?.[0]).toBe(events);
  });

  it('tells the announcer when two players share the screen', () => {
    new TickPipeline(makeHost({ localTwo: () => true })).consume([], LIVE_TICK);
    expect(got.announce?.[2]).toBe(true);
  });

  it('live passes sound=true to cleanse', () => {
    new TickPipeline(makeHost()).consume([], LIVE_TICK);
    expect(got.cleanse?.[1]).toBe(true);
  });

  it('skips missing feeds and uses a feed set after construction', () => {
    const late: { rounds?: (e: readonly SimEvent[]) => void } = {};
    const p = new TickPipeline(makeHost({ fx: () => undefined, audio: () => undefined, rounds: () => late.rounds, terrain: () => undefined }));
    p.consume([], LIVE_TICK);
    expect(order).toEqual(['cleanse', 'casts', 'announce', 'poses', 'ccFeed', 'gemFx', 'trapFx', 'ccDr', 'motion', 'benchSupport']);
    order.length = 0;
    late.rounds = sink('rounds');
    p.consume([], REPLAY_TICK);
    expect(order).toEqual(['cleanse', 'rounds', 'poses', 'ccFeed', 'gemFx', 'trapFx', 'ccDr', 'motion', 'benchSupport']);
  });

  it('hands every consumer the same events array', () => {
    const events: SimEvent[] = [];
    new TickPipeline(makeHost()).consume(events, LIVE_TICK);
    for (const name of LIVE.filter((n) => n !== 'casts')) expect(got[name]?.[0], name).toBe(events);
  });

  it('keeps one CastDetector across calls', () => {
    const p = new TickPipeline(makeHost());
    p.consume([], LIVE_TICK);
    const first = got.casts?.[0];
    p.consume([], LIVE_TICK);
    expect(first).toMatchObject({ kind: 'cast' });
    expect(got.casts?.[0]).toBe(first);
  });

  it('calls a replaced audio.consume, read fresh each call', () => {
    const calls: string[] = [];
    const audio = { audio: { consume: sink('audio') } };
    const p = new TickPipeline(makeHost({ audio: () => audio }));
    p.consume([], LIVE_TICK);
    audio.audio.consume = () => { calls.push('replaced'); };
    order.length = 0;
    p.consume([], LIVE_TICK);
    expect(calls).toEqual(['replaced']);
    expect(order).not.toContain('audio');
  });
});
