import { describe, expect, it } from 'vitest';
import { LOOKAHEAD_S, StageMusicPlayer, midiHz, type MusicContext, type MusicHost } from './stage-music-player';
import { loopMs, stepsFor } from './stage-music-score';

interface Rec {
  type: string;
  hz: number;
  start: number;
  stop: number;
  disconnected: boolean;
  gainTarget: unknown;
}

function fake(): { ctx: MusicContext & { currentTime: number }; recs: Rec[]; ends: (() => void)[] } {
  const recs: Rec[] = [];
  const ends: (() => void)[] = [];
  const ctx = {
    currentTime: 0,
    createGain() {
      const g = {
        gain: { value: 0, setValueAtTime: () => 0, exponentialRampToValueAtTime: () => 0 },
        connect(d: unknown) {
          g.dest = d;
        },
        disconnect() {},
        dest: undefined as unknown,
      };
      return g;
    },
    createOscillator() {
      const rec: Rec = { type: '', hz: 0, start: -1, stop: -1, disconnected: false, gainTarget: undefined };
      recs.push(rec);
      const o = {
        frequency: {
          set value(v: number) {
            rec.hz = v;
          },
          setValueAtTime: () => 0,
          exponentialRampToValueAtTime: () => 0,
        },
        set type(t: string) {
          rec.type = t;
        },
        connect() {},
        disconnect() {
          rec.disconnected = true;
        },
        start(w?: number) {
          rec.start = w ?? 0;
        },
        stop(w?: number) {
          rec.stop = w ?? 0;
        },
        onended: null as (() => void) | null,
      };
      return o as unknown as ReturnType<MusicContext['createOscillator']>;
    },
  };
  return { ctx: ctx, recs, ends };
}

function host(ctx: MusicContext, o: { muted?: boolean; unlocked?: boolean } = {}): MusicHost & { muted: boolean } {
  return { ctx, buses: { music: {} }, muted: o.muted ?? false, isUnlocked: o.unlocked ?? true };
}

/** Runs the player in 100 ms audio-clock steps until `untilMs` of score time has been scheduled. */
function run(p: StageMusicPlayer, ctx: { currentTime: number }, untilMs: number): void {
  p.start();
  for (let ms = 0; ms <= untilMs; ms += 100) {
    ctx.currentTime = ms / 1000;
    p.tick();
  }
}

describe('StageMusicPlayer', () => {
  it('schedules exactly the score notes for one loop with exact times and pitches', () => {
    const { ctx, recs } = fake();
    const p = new StageMusicPlayer(host(ctx), 'fire');
    const len = loopMs('fire');
    run(p, ctx, len - LOOKAHEAD_S * 1000);
    const want = stepsFor('fire', 0, len);
    expect(recs).toHaveLength(want.length);
    want.forEach((n, i) => {
      const r = recs[i] as (typeof recs)[number];
      expect(r.start).toBeCloseTo(n.startMs / 1000, 9);
      expect(r.stop).toBeCloseTo((n.startMs + n.durMs) / 1000, 9);
      expect(r.hz).toBe(midiHz(n.midi));
      expect(r.type).toBe(n.voice === 'bass' ? 'triangle' : 'sine');
    });
    expect(midiHz(69)).toBe(440);
  });

  it('never schedules a note twice across overlapping ticks', () => {
    const { ctx, recs } = fake();
    const p = new StageMusicPlayer(host(ctx), 'water');
    run(p, ctx, 3000);
    const starts = recs.map((r) => `${String(r.start)}/${String(r.hz)}`);
    expect(new Set(starts).size).toBe(starts.length);
  });

  it('is silent while muted but keeps the clock, and resumes after unmute', () => {
    const { ctx, recs } = fake();
    const h = host(ctx, { muted: true });
    const p = new StageMusicPlayer(h, 'earth');
    run(p, ctx, 2000);
    expect(recs).toHaveLength(0);
    h.muted = false;
    ctx.currentTime = 2.5;
    p.tick();
    expect(recs.length).toBeGreaterThan(0);
    expect(Math.min(...recs.map((r) => r.start))).toBeGreaterThanOrEqual(2.5);
  });

  it('is silent while audio is still locked', () => {
    const { ctx, recs } = fake();
    run(new StageMusicPlayer(host(ctx, { unlocked: false }), 'air'), ctx, 2000);
    expect(recs).toHaveLength(0);
  });

  it('stop disposes live nodes and halts scheduling; dispose is idempotent', () => {
    const { ctx, recs } = fake();
    const p = new StageMusicPlayer(host(ctx), 'void');
    run(p, ctx, 1000);
    expect(p.liveNodes).toBeGreaterThan(0);
    const n = recs.length;
    p.dispose();
    expect(p.liveNodes).toBe(0);
    expect(p.isRunning).toBe(false);
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.disconnected)).toBe(true);
    ctx.currentTime = 5;
    p.tick();
    p.dispose();
    expect(recs).toHaveLength(n);
  });

  it('skips notes that ended during a stall instead of bursting them with past start times', () => {
    const { ctx, recs } = fake();
    const p = new StageMusicPlayer(host(ctx), 'fire');
    p.start();
    ctx.currentTime = 0.1;
    p.tick();
    const before = recs.length;
    ctx.currentTime = 30.1;
    p.tick();
    const fresh = recs.slice(before);
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((r) => r.stop > 30.1)).toBe(true);
    const overlapping = stepsFor('fire', 0, 30100 + LOOKAHEAD_S * 1000).filter(
      (n) => (n.startMs + n.durMs) / 1000 > 30.1 && n.startMs / 1000 < 30.1 + LOOKAHEAD_S,
    );
    expect(fresh.length).toBeLessThanOrEqual(overlapping.length);
    expect(p.liveNodes).toBeLessThanOrEqual(before + overlapping.length);
  });
});
