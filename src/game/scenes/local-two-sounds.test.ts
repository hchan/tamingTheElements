import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SimEventKind, type RenderView, type SimEvent } from '@core/index';

const collectSide = vi.hoisted(() => vi.fn());
vi.mock('./Hud', () => ({ HUD_SCENE: 'Hud' }));
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../audio/sfx', () => ({ playSfx: () => undefined }));
vi.mock('../hud/bars', () => ({ collectSide }));

import { LowHealthWatch, type Announcement, type Announcer } from '../a11y/announcer';
import { pickCues } from '../audio/arcade-cues';
import { cueFor } from '../audio/sound-map';
import { LOCAL_TWO_KEY } from '../platform/local-side';
import { pollLowHealth } from './arena-feeds';
import { LIVE_TICK, TickPipeline, type TickPipelineHost } from './arena-tick-pipeline';

/** What the speakers are handed for `events` by a live tick. */
function heard(events: SimEvent[], localTwo: boolean): readonly SimEvent[] {
  let got: readonly SimEvent[] = [];
  const nothing = (): undefined => undefined;
  const host = {
    view: nothing, world: nothing, fx: nothing, cleanseFx: nothing, swapNotice: nothing, announcer: nothing, rounds: nothing, terrain: nothing,
    poses: nothing, ccFeed: nothing, gemFx: nothing, trapFx: nothing, ccDr: nothing, motion: nothing, benchSupport: nothing,
    audio: () => ({ audio: { consume: (e: readonly SimEvent[]) => { got = e; } } }), localTwo: () => localTwo,
  } as unknown as TickPipelineHost;
  new TickPipeline(host).consume(events, LIVE_TICK);
  return got;
}

const ended = (kind: SimEvent['kind'], winner: number): SimEvent => ({ tick: 1, sourceId: 0, seq: 0, kind, winner });
const synth = (e: SimEvent): string[] => {
  const names: string[] = [];
  pickCues(e, (name, pitch) => { names.push(`${name}@${String(pitch)}`); });
  return names;
};

describe('round and match sounds with two players at one screen', () => {
  it('plays the winning sounds when Player 2 wins', () => {
    const [match, round] = heard([ended(SimEventKind.matchEnded, 1), ended(SimEventKind.roundEnded, 1)], true);
    expect(cueFor(match as SimEvent)?.id).toBe('victory');
    expect(synth(match as SimEvent)).toEqual(['match@1']);
    expect(synth(round as SimEvent)).toEqual(['youWin@1']);
  });

  it('leaves a draw, and the one-player defeat, as they were', () => {
    expect(synth(heard([ended(SimEventKind.roundEnded, -1)], true)[0] as SimEvent)).toEqual(['roundEnd@1']);
    expect(cueFor(heard([ended(SimEventKind.matchEnded, 1)], false)[0] as SimEvent)?.id).toBe('death');
    expect(synth(heard([ended(SimEventKind.roundEnded, 1)], false)[0] as SimEvent)).toEqual(['youLose@1']);
  });
});

describe('low health with two players at one screen', () => {
  beforeEach(() => {
    collectSide.mockImplementation((_v: unknown, side: number) => ({ active: { hp: side === 1 ? 10 : 100, maxHp: 100 } }));
  });
  const poll = (localTwo: boolean): string[] => {
    const lines: string[] = [];
    const announcer = { say: (a: Announcement) => { lines.push(a.text); } } as unknown as Announcer;
    const scene = { registry: new Map([[LOCAL_TWO_KEY, localTwo]]) } as never;
    const watch = new LowHealthWatch();
    const vignette = { set: () => undefined } as never;
    pollLowHealth(scene, announcer, {} as RenderView, watch, vignette);
    pollLowHealth(scene, announcer, {} as RenderView, watch, vignette);
    return lines;
  };

  it('speaks for Player 2 too, once', () => {
    expect(poll(true)).toEqual(['Player 2: low health.']);
  });

  it('names Player 1 when it is their health that runs low', () => {
    collectSide.mockImplementation((_v: unknown, side: number) => ({ active: { hp: side === 1 ? 100 : 10, maxHp: 100 } }));
    expect(poll(true)).toEqual(['Player 1: low health.']);
  });

  it('watches only you in a one-player fight', () => {
    expect(poll(false)).toEqual([]);
  });
});
