// A called partner's move is heard: its cooldown is put back after the cast, so no action bar shows it and only `assistCast` does.
import { characterId, Cmd, createMatch, createRenderView, RoundPhase, SimEventKind, step, type SimEvent } from '@core/index';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { arcadeSetup } from '../app/arcade-setup';
import { playSfx } from '../audio/sfx';
import { LIVE_TICK, REPLAY_TICK, TickPipeline, type TickPipelineHost } from './arena-tick-pipeline';

vi.mock('phaser', () => ({ default: { Scene: class { readonly stub = true; } } }));
vi.mock('../audio/sfx', () => ({ playSfx: vi.fn() }));

const none = (): undefined => undefined;

/** Player 1 calls the partner in a real 2v2; returns what was asked of the audio on the ticks of the partner's cast. */
function callPartner(partner: string, live = true): { samples: string[]; cues: unknown[][]; casts: number } {
  const world = createMatch(arcadeSetup({ player: characterId('rokcore'), partner: characterId(partner), enemy: characterId('pax'), level: 'easy' } as never, 7));
  const view = createRenderView(world);
  const samples: string[] = [];
  const audio = { audio: { consume: () => undefined, playSfx: (id: string) => { samples.push(id); } } };
  const host = new Proxy<Record<string, unknown>>({ view: () => view, audio: () => audio }, {
    get: (t, k: string) => t[k] ?? (k === 'side' || k === 'localTwo' ? undefined : none),
  }) as unknown as TickPipelineHost;
  const pipeline = new TickPipeline(host);
  const tick = (cmd: number): readonly SimEvent[] => {
    const events = step(world, [cmd, 0]);
    pipeline.consume(events, live ? LIVE_TICK : REPLAY_TICK);
    return events;
  };
  for (let i = 0; i < 600 && view.arcade()?.phase !== RoundPhase.fight; i++) tick(0);
  for (let i = 0; i < 5; i++) tick(0);
  samples.length = 0;
  vi.mocked(playSfx).mockClear();
  let casts = 0;
  for (let i = 0; i < 40; i++) casts += tick(i < 3 ? Cmd.assist : 0).filter((e) => e.kind === SimEventKind.assistCast).length;
  return { samples, cues: vi.mocked(playSfx).mock.calls, casts };
}

describe('a called partner is heard casting', () => {
  beforeEach(() => { vi.mocked(playSfx).mockClear(); });

  it('plays the partner ability sound and its element cue once', () => {
    const r = callPartner('sindarosa');
    expect(r.casts).toBe(1);
    expect(r.samples).toEqual(['fireBreath']);
    expect(r.cues).toEqual([['cast', 'fire']]);
  });

  it('plays the rope when the partner slot is its Snag', () => {
    const r = callPartner('curomo');
    expect(r.casts).toBe(1);
    expect(r.samples).toEqual(['entanglingVines']);
    expect(r.cues).toEqual([['cast', 'water']]);
  });

  it('stays silent in a replay', () => {
    const r = callPartner('sindarosa', false);
    expect(r.casts).toBe(1);
    expect(r.samples).toEqual([]);
    expect(r.cues).toEqual([]);
  });
});
