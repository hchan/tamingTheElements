import { describe, expect, it } from 'vitest';
import { SimEventKind } from '@core/index';
import { addArcadeLayer } from './arcade-audio';
import { ev, fakeCtx, SOUNDS, synthSources, type FakeNode } from './arcade-audio-testkit';
import { AudioManager } from './audio-manager';
import { settle } from './audio-testkit';
import { createSynth, type SfxContext } from './element-sfx';
import { LIMITER, LIMITER_TRIM, limiterFor, type LimiterContext } from './limiter';
import { createSampler, type SampleContext } from './sample-sfx';
import { createSfx } from './sfx';

/** Gain structure only: what is wired to what. Nobody has listened to it, and a fake context compresses nothing. */

interface Squash extends FakeNode {
  threshold: { value: number };
  knee: { value: number };
  ratio: { value: number };
  attack: { value: number };
  release: { value: number };
}

/** The shared fake context, with a compressor node (and sample decoding). */
function limitedCtx() {
  const f = fakeCtx();
  const squashers: Squash[] = [];
  Object.assign(f.ctx, {
    decodeAudioData: () => Promise.resolve({ duration: 1 }),
    createDynamicsCompressor: () => {
      const n = f.ctx.createGain() as unknown as Squash;
      n.kind = 'compressor';
      for (const key of ['threshold', 'knee', 'ratio', 'attack', 'release'] as const) n[key] = { value: NaN };
      squashers.push(n);
      return n;
    },
  });
  const into = (dest: unknown): FakeNode[] => f.nodes.filter((n) => n.outs.has(dest));
  return { ...f, squashers, into };
}

/** `ctx.destination` is fed by one gain (the trim), which is fed by the one compressor. */
function expectOneLimiter(t: ReturnType<typeof limitedCtx>): { squash: Squash; trim: FakeNode } {
  expect(t.squashers).toHaveLength(1);
  const squash = t.squashers[0] as Squash;
  const last = t.into(t.ctx.destination);
  expect(last, 'only the limiter reaches the destination').toHaveLength(1);
  const trim = last[0] as FakeNode;
  expect(t.into(trim)).toEqual([squash]);
  return { squash, trim };
}

describe('output limiter', () => {
  it('is a fast, hard compressor just under full scale, with the make-up gain taken off again', () => {
    const t = limitedCtx();
    limiterFor(t.ctx as unknown as LimiterContext);
    const { squash, trim } = expectOneLimiter(t);
    for (const [key, value] of Object.entries(LIMITER)) expect(squash[key as keyof typeof LIMITER].value, key).toBe(value);
    expect(LIMITER.threshold).toBeGreaterThanOrEqual(-6);
    expect(LIMITER.ratio).toBeGreaterThanOrEqual(12);
    expect(LIMITER.attack).toBeLessThanOrEqual(0.005);
    // Web Audio's make-up gain: (1 / gain of the curve at full scale) ^ 0.6. The trim cancels it, so quiet sound is unchanged.
    const atFullScaleDb = LIMITER.threshold - LIMITER.threshold / LIMITER.ratio;
    const makeUp = (1 / 10 ** (atFullScaleDb / 20)) ** 0.6;
    expect(trim.gain.value).toBe(LIMITER_TRIM);
    expect(trim.gain.value * makeUp).toBeCloseTo(1, 10);
  });

  it('takes the whole battle once: samples, synth cues and music, behind the mute and the volumes', () => {
    const t = limitedCtx();
    const audio = new AudioManager({ ctx: t.ctx, buffers: new Map(SOUNDS.map((s) => [s, s])) });
    void audio.unlock();
    const dispose = addArcadeLayer(audio, () => false);
    audio.consume([ev(SimEventKind.damage, { amount: 9 }, 100), ev(SimEventKind.ko, { team: 1 }, 100, 1)]);
    expect(synthSources(t.nodes).length).toBeGreaterThan(0);
    const { squash, trim } = expectOneLimiter(t);
    const fed = t.into(squash);
    expect(fed, 'the master alone feeds the limiter').toHaveLength(1);
    const master = fed[0] as FakeNode;
    expect(t.into(master)).toHaveLength(3); // the music, sfx and ui buses
    audio.setMuted(true);
    expect(master.gain.value).toBe(0);
    audio.setMuted(false);
    audio.setBusVolume('sfx', 0.25);
    expect(audio.buses.sfx.gain.value).toBe(0.25);
    expect(trim.gain.value, 'the trim is not a volume').toBe(LIMITER_TRIM);
    dispose();
    audio.dispose();
    expect(squash.outs.size + trim.outs.size + master.outs.size).toBe(0);
  });

  it('takes the page sounds once too: synth, samples and the match-end tail', async () => {
    const t = limitedCtx();
    let gesture = (): void => undefined;
    const sfx = createSfx({
      makeContext: () => t.ctx as unknown as SfxContext,
      loadSynth: () => Promise.resolve({ createSynth }),
      loadSamples: (c, dest) => Promise.resolve(createSampler(c as unknown as SampleContext, () => Promise.resolve(new ArrayBuffer(1)), [{ id: 'sfx_earth_hit', url: 'x' }], dest)),
      storage: undefined,
      target: { addEventListener: (_type, l) => { gesture = l; }, removeEventListener: () => undefined },
    });
    gesture();
    await settle();
    await settle();
    sfx.play('hit', 'earth'); // the sample
    sfx.play('click', 'fire'); // no sample: the synth
    expect(t.nodes.some((n) => n.kind === 'osc' || n.kind === 'buffer')).toBe(true);
    expect(sfx.playTail({})).toBe(true);
    const { squash } = expectOneLimiter(t);
    expect(t.into(squash).length, 'the synth output, the sample and the tail').toBe(3);
    sfx.dispose();
  });

  it.each([
    ['has no compressor', undefined],
    ['refuses one', () => { throw new Error('NotSupportedError'); }],
  ])('plays straight to the destination where the context %s', (_name, createDynamicsCompressor) => {
    const t = fakeCtx();
    Object.assign(t.ctx, { createDynamicsCompressor });
    const audio = new AudioManager({ ctx: t.ctx, buffers: new Map() });
    expect(t.nodes.filter((n) => n.outs.has(t.ctx.destination))).toHaveLength(1);
    audio.dispose();
  });
});
