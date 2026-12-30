import { describe, expect, it, vi } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { AudioManager, DUCK_GAIN, DUCK_MS, type AudioContextLike, type GainLike } from './audio-manager';
import { cueFor } from './sound-map';
import manifest from '../assets/manifest.generated.json';

function fakeCtx(state = 'suspended') {
  const started: unknown[] = [];
  const gains: GainLike[] = [];
  const resume = vi.fn(() => Promise.resolve());
  const ctx = {
    state,
    destination: {},
    currentTime: 0,
    resume,
    createGain: () => {
      const g = { gain: { value: 1 }, connect: vi.fn() };
      gains.push(g);
      return g;
    },
    createBufferSource: () => ({
      buffer: null as unknown,
      connect: vi.fn(),
      start() {
        started.push(this.buffer);
      },
    }),
  };
  return { ctx: ctx as AudioContextLike & { currentTime: number }, started, gains, resume };
}

const ev = (kind: SimEvent['kind'], seq = 0, tick = 1): SimEvent => ({ tick, sourceId: 1, kind, seq });
const buffers = new Map<string, unknown>(['damage', 'death', 'swap'].map((id) => [id, id]));

describe('sound map', () => {
  it('only maps to ids present in the manifest', () => {
    const ids = new Set(manifest.sounds.map((s) => s.id));
    for (const k of Object.values(SimEventKind)) {
      const cue = cueFor(ev(k));
      if (cue) expect(ids.has(cue.id)).toBe(true);
    }
  });
});

describe('legacy sound cues', () => {
  const withWinner = (winner: number): SimEvent => ({ ...ev(SimEventKind.matchEnded), winner });
  it('plays victory only for a player win, death for a defeat or draw, and nothing for a single death', () => {
    expect([cueFor(withWinner(0))?.id, cueFor(withWinner(1))?.id, cueFor(withWinner(-1))?.id]).toEqual(['victory', 'death', 'death']);
    expect(cueFor(ev(SimEventKind.died))).toBeUndefined();
    expect(cueFor(ev(SimEventKind.captureFailed))?.id).toBe('evilLaugh');
  });
});

describe('AudioManager unlock failures', () => {
  it('a rejected resume leaves it locked, raises no unhandled rejection, and a later unlock retries', async () => {
    const { ctx, resume } = fakeCtx();
    resume.mockImplementationOnce(() => Promise.reject(new Error('not allowed')));
    const a = new AudioManager({ ctx, buffers });
    await a.unlock();
    await new Promise((r) => setTimeout(r, 0));
    expect(a.isUnlocked).toBe(false);
    await a.unlock();
    expect(a.isUnlocked).toBe(true);
    expect(resume).toHaveBeenCalledTimes(2);
  });

  it('a synchronously throwing resume does not throw out of unlock', async () => {
    const { ctx, resume } = fakeCtx();
    resume.mockImplementation(() => {
      throw new Error('closed');
    });
    const a = new AudioManager({ ctx, buffers });
    expect(() => void a.unlock()).not.toThrow();
    await Promise.resolve();
    expect(a.isUnlocked).toBe(false);
  });
});

describe('AudioManager', () => {
  it('resumes once on first gesture and stays silent before it', () => {
    const { ctx, started, resume } = fakeCtx();
    const a = new AudioManager({ ctx, buffers });
    resume.mockImplementation(() => { Object.assign(ctx, { state: 'running' }); return Promise.resolve(); });
    a.consume([ev(SimEventKind.damage, 0)]);
    expect(started).toHaveLength(0);
    void a.unlock();
    void a.unlock();
    expect(resume).toHaveBeenCalledTimes(1);
    a.consume([ev(SimEventKind.damage, 1)]);
    expect(started).toEqual(['damage']);
  });

  it('dedupes by event id', () => {
    const { ctx, started } = fakeCtx('running');
    const a = new AudioManager({ ctx, buffers });
    void a.unlock();
    a.consume([ev(SimEventKind.damage)]);
    a.consume([ev(SimEventKind.damage)]);
    a.consume([ev(SimEventKind.damage, 1)]);
    expect(started).toHaveLength(2);
  });

  it('toggles mute via the input effect and reports it', () => {
    const { ctx, started, gains } = fakeCtx('running');
    const onMuteChange = vi.fn();
    const a = new AudioManager({ ctx, buffers, onMuteChange });
    void a.unlock();
    a.handleInputEffect({ kind: 'toggleMute' });
    expect(a.muted).toBe(true);
    expect(gains[0]?.gain.value).toBe(0);
    a.consume([ev(SimEventKind.damage)]);
    expect(started).toHaveLength(0);
    a.handleInputEffect({ kind: 'toggleMute' });
    expect(gains[0]?.gain.value).toBe(1);
    expect(onMuteChange.mock.calls).toEqual([[true], [false]]);
  });

  it('ducks music on big cues then restores', () => {
    const { ctx, gains } = fakeCtx('running');
    const a = new AudioManager({ ctx, buffers });
    void a.unlock();
    a.consume([{ ...ev(SimEventKind.matchEnded), winner: 1 }]);
    expect(gains[1]?.gain.value).toBe(DUCK_GAIN);
    ctx.currentTime = DUCK_MS / 1000 + 0.1;
    a.updateDuck();
    expect(gains[1]?.gain.value).toBe(1);
  });

  it('a duck cue never shortens a longer duck already running', () => {
    const { ctx, gains } = fakeCtx('running');
    const a = new AudioManager({ ctx, buffers: new Map([['capture', 'capture'], ['x', 'x']]) });
    void a.unlock();
    ctx.currentTime = 1.0;
    a.duckUntil = 2000;
    a.consume([ev(SimEventKind.captured)]);
    expect(a.duckUntil).toBe(2000);
    expect(gains[1]?.gain.value).toBe(DUCK_GAIN);
    a.duckUntil = 2000;
    a.playSfx('x', true);
    expect(a.duckUntil).toBe(2000);
    a.updateDuck();
    expect(gains[1]?.gain.value).toBe(DUCK_GAIN);
  });

  it('a super start plays its whoosh and ducks the music (Arcade; FUN-DESIGN section 3)', () => {
    const { ctx, gains, started } = fakeCtx('running');
    const a = new AudioManager({ ctx, buffers: new Map([['whoosh', 'whoosh']]) });
    void a.unlock();
    a.consume([ev(SimEventKind.superStarted)]);
    expect(started).toEqual(['whoosh']);
    expect(gains[1]?.gain.value).toBe(DUCK_GAIN);
  });

  it('keeps the last good bus volume when given NaN, Infinity or -Infinity', () => {
    const { ctx, gains } = fakeCtx('running');
    const a = new AudioManager({ ctx, buffers });
    a.setBusVolume('sfx', 0.4);
    a.setBusVolume('music', 0.6);
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      a.setBusVolume('sfx', bad);
      a.setBusVolume('music', bad);
      expect(gains[2]?.gain.value).toBe(0.4);
      expect(gains[1]?.gain.value).toBe(0.6);
    }
  });

  it('varies the damage sample rate by hit size and sequence, and leaves other cues alone', () => {
    const rates: (number | undefined)[] = [];
    const { ctx } = fakeCtx('running');
    ctx.createBufferSource = () => {
      const src = {
        buffer: null as unknown,
        playbackRate: { value: 1 },
        connect: vi.fn(),
        start: () => {
          rates.push(src.playbackRate.value);
        },
      };
      return src;
    };
    const a = new AudioManager({ ctx, buffers: new Map([['damage', 'd'], ['swap', 's']]) });
    void a.unlock();
    a.consume([{ ...ev(SimEventKind.damage, 0), amount: 0 }, { ...ev(SimEventKind.damage, 1), amount: 0 }, { ...ev(SimEventKind.damage, 2), amount: 400 }]);
    a.consume([ev(SimEventKind.swapped, 3)]);
    expect(rates[0]).not.toBe(rates[1]);
    expect(rates[2]).toBeLessThan(rates[0] as number);
    expect(rates[3]).toBe(1);
  });

  it('is silent after dispose and dispose stays idempotent', () => {
    const { ctx } = fakeCtx('running');
    const create = vi.spyOn(ctx, 'createBufferSource');
    const a = new AudioManager({ ctx, buffers });
    void a.unlock();
    a.dispose();
    a.consume([ev(SimEventKind.damage)]);
    a.playSfx('damage', true);
    a.updateDuck();
    expect(create).not.toHaveBeenCalled();
    expect(() => {
      a.dispose();
    }).not.toThrow();
  });

  it('plays the Ice Shock file, recorded far hotter than the other casts, through a trim ahead of the effects bus', () => {
    const { ctx } = fakeCtx('running');
    const into: unknown[] = [];
    const connects: unknown[] = [];
    const gain = ctx.createGain.bind(ctx);
    const make = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => Object.assign(make(), { connect: (dest: unknown) => { into.push(dest); } });
    const a = new AudioManager({ ctx, buffers: new Map([['iceShock', 'iceShock'], ['rockBullet', 'rockBullet']]) });
    void a.unlock();
    ctx.createGain = () => Object.assign(gain(), { connect: (dest: unknown) => { connects.push(dest); } });
    a.playSfx('rockBullet');
    a.playSfx('iceShock');
    a.playSfx('iceShock');
    const trim = into[1] as GainLike;
    expect(into[0]).toBe(a.buses.sfx);
    expect(trim).not.toBe(a.buses.sfx);
    expect(into[2]).toBe(trim);
    expect(trim.gain.value).toBe(0.4);
    expect(connects).toEqual([a.buses.sfx]);
  });
});

describe('a result a rollback gives to the other side', () => {
  const end = (winner: number): SimEvent => ({ tick: 500, sourceId: -1, kind: SimEventKind.matchEnded, seq: 0, winner });

  it('plays the other fanfare, on the tail player that stops the wrong one, and not the same one twice', async () => {
    const tail = vi.fn(() => true);
    const manager = new AudioManager({ ctx: fakeCtx('running').ctx, buffers: new Map([['victory', 'victory'], ['death', 'death']]), tail });
    await manager.unlock();
    manager.consume([end(0)]);
    manager.consume([end(1)]);
    manager.consume([end(1)]);
    expect(tail.mock.calls).toEqual([['victory'], ['death']]);
  });
});
