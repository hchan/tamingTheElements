/* eslint-disable @typescript-eslint/no-non-null-assertion -- test indexes arrays whose length the spec fixes */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type KoParticleKind, type KoParticleSpec, REST_ALPHA, koParticles, particleEl } from './ko-collapse-particles';

interface Call { frames: Keyframe[]; opts: KeyframeAnimationOptions }

function build(particle: KoParticleKind, count = 3, ms = 1000): { els: HTMLElement[]; calls: Call[]; spec: KoParticleSpec } {
  const calls: Call[] = [];
  Object.defineProperty(HTMLElement.prototype, 'animate', {
    configurable: true,
    value: (frames: Keyframe[], opts: KeyframeAnimationOptions) => { calls.push({ frames, opts }); return {}; },
  });
  const spec: KoParticleSpec = { particle, count, color: '#abc', ms };
  return { els: koParticles(spec).map((p) => particleEl(spec, p)), calls, spec };
}

afterEach(() => { Reflect.deleteProperty(HTMLElement.prototype, 'animate'); vi.restoreAllMocks(); });

describe('koParticles', () => {
  it('is deterministic with exact first-particle layouts', () => {
    // i=0 hash recomputed here from the documented index hash
    const h = Math.imul(1, 2654435761) >>> 0;
    const a = (h >>> 8) % 100;
    const b = (h >>> 16) % 100;
    const [e] = koParticles({ particle: 'ember', count: 1, color: '#fff', ms: 1 });
    expect(e).toEqual({ x: 20 + Math.floor(a * 0.6), dx: Math.floor(b / 2) - 25, dy: -(50 + b), size: 3 + (b % 3), delay: 0 });
    expect(koParticles({ particle: 'ash', count: 4, color: '#fff', ms: 1 })).toEqual(koParticles({ particle: 'ash', count: 4, color: '#fff', ms: 1 }));
  });

  it('staggers delay per kind', () => {
    const step = (k: KoParticleKind): number => koParticles({ particle: k, count: 3, color: '#fff', ms: 1 })[2]!.delay / 2;
    expect([step('ember'), step('spark'), step('ash'), step('droplet'), step('mote'), step('wisp'), step('splat'), step('dust')]).toEqual([90, 45, 110, 30, 70, 50, 60, 60]);
  });

  it('splat and wisp use the wide low x band, others 20..79', () => {
    for (const p of koParticles({ particle: 'splat', count: 30, color: '#fff', ms: 1 })) { expect(p.x).toBeGreaterThanOrEqual(4); expect(p.x).toBeLessThanOrEqual(4 + 91); expect(p.dx).toBe(0); expect(p.dy).toBe(0); }
    for (const p of koParticles({ particle: 'ember', count: 30, color: '#fff', ms: 1 })) { expect(p.x).toBeGreaterThanOrEqual(20); expect(p.x).toBeLessThanOrEqual(79); }
  });

  it('x and droplet side follow the index hash exactly', () => {
    const ha = (i: number): number => ((Math.imul(i + 1, 2654435761) >>> 0) >>> 8) % 100;
    const splat = koParticles({ particle: 'splat', count: 30, color: '#fff', ms: 1 });
    const drop = koParticles({ particle: 'droplet', count: 30, color: '#fff', ms: 1 });
    splat.forEach((p, i) => { expect(p.x).toBe(4 + Math.floor(ha(i) * 0.92)); });
    drop.forEach((p, i) => { expect(Math.sign(p.dx)).toBe(ha(i) < 50 ? -1 : 1); });
  });

  it('droplets split left/right by a and rise', () => {
    const ps = koParticles({ particle: 'droplet', count: 40, color: '#fff', ms: 1 });
    expect(ps.some((p) => p.dx < 0) && ps.some((p) => p.dx > 0)).toBe(true);
    expect(ps.every((p) => p.dy <= -34)).toBe(true);
  });
});

describe('particleEl', () => {
  it('builds absolutely positioned dots with the colour and a glow', () => {
    const { els } = build('ember', 2);
    const p = koParticles({ particle: 'ember', count: 2, color: '#abc', ms: 1000 })[1]!;
    expect(els[1]!.className).toBe('matchEndKoParticle');
    expect(els[1]!.style.left).toBe(`${String(p.x)}%`);
    expect(els[1]!.style.width).toBe(`${String(p.size)}px`);
    expect(els[1]!.style.cssText).toContain('box-shadow');
    expect(els[1]!.style.cssText).not.toContain('COLOR');
  });

  it.each(['mote', 'splat', 'wisp'] as const)('%s rests at REST_ALPHA with fill both and a late delay', (k) => {
    const { calls, spec } = build(k, 2, 1000);
    const p = koParticles({ ...spec })[1]!;
    expect(REST_ALPHA).toBe(0.6);
    expect(calls[1]!.frames.at(-1)!.opacity).toBe(REST_ALPHA);
    expect(calls[1]!.opts).toMatchObject({ duration: 500, delay: 600 + p.delay, fill: 'both' });
  });

  it.each(['ember', 'ash', 'dust', 'droplet', 'spark'] as const)('%s fades to 0 with fill backwards', (k) => {
    const { calls } = build(k, 1, 1000);
    expect(calls[0]!.frames.at(-1)!.opacity).toBe(0);
    expect(calls[0]!.opts).toMatchObject({ duration: k === 'spark' ? 1000 : 1400, delay: 0, fill: 'backwards' });
  });

  it('peak opacity per kind and droplet falls back to the base', () => {
    const peak = (k: KoParticleKind): number | undefined => build(k, 1).calls[0]!.frames[1]!.opacity as number | undefined;
    expect([peak('ember'), peak('spark'), peak('ash'), peak('dust'), peak('droplet')]).toEqual([1, 1, 0.7, 0.5, 0.9]);
    const d = build('droplet', 1);
    expect(d.calls[0]!.frames[2]!.transform).toMatch(/, 0px\)$/);
  });

  it('wisp is squashed and lifted by delay mod 14', () => {
    const { els, spec } = build('wisp', 3);
    const p = koParticles(spec)[2]!;
    expect(els[2]!.style.width).toBe(`${String(p.size * 3)}px`);
    expect(els[2]!.style.height).toBe(`${String(Math.floor(p.size / 3))}px`);
    expect(els[2]!.style.bottom).toBe(`${String(p.delay % 14)}px`);
  });
});
