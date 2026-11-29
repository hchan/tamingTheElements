import { describe, expect, it } from 'vitest';
import { EntityFlag, type RenderView } from '@core/index';
import { drawnCharacters } from './pose-probe';
import { GRIM_SUFFIX } from '../fx/hero-grade';

interface FakeChar {
  id: number;
  flags: number;
  sprite: string;
  element: string;
}

function viewOf(chars: FakeChar[]): RenderView {
  return { forEachCharacter: (fn: (c: FakeChar) => void) => { chars.forEach(fn); } } as unknown as RenderView;
}

function fakeImage(key: string, over: Record<string, unknown> = {}) {
  return {
    x: 10,
    y: 0,
    flipX: false,
    rotation: 0,
    displayWidth: 100,
    displayHeight: 200,
    texture: { key },
    frame: { name: 'f0', width: 100, height: 200, customData: {} },
    ...over,
  };
}

const slots = (): { back: number[]; mRot: number[]; mOy: number[]; mAlpha: number[] } => ({ back: [], mRot: [], mOy: [], mAlpha: [] });
const depth = (): { z: number[]; dolly: number[] } => ({ z: [], dolly: [] });
const run = (chars: FakeChar[], images: Record<number, unknown>, s = slots(), d = depth()) =>
  drawnCharacters(viewOf(chars), { peek: (id) => (images[id] ? { image: images[id] } : undefined) as never }, s as never, d as never);
const char = (id: number, flags = 0, sprite = 'x', element = 'none'): FakeChar => ({ id, flags, sprite, element });

describe('drawnCharacters', () => {
  it('reports texture, frame, flip, box span and defaults for an unboxed frame', () => {
    const out = run([char(3, 0, 'fiara', 'fire')], { 3: fakeImage('fiara') });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      id: 3, texture: 'fiara', frame: 'f0', flipX: false, rotation: 0, graded: false, bodyHeight: 200,
      boxL: 10, boxR: 110, back: 0, motif: 'hover', motifRot: 0, motifOy: 0, motifAlpha: 1, depth: 0, dolly: 1,
    });
  });

  it('strips the grim suffix and flags the texture as graded', () => {
    const out = run([char(1)], { 1: fakeImage('fiara' + GRIM_SUFFIX) });
    expect(out[0]?.texture).toBe('fiara');
    expect(out[0]?.graded).toBe(true);
  });

  it('scales body height by the box share for a boxed frame', () => {
    const frame = { name: 'b', width: 100, height: 200, customData: { tteBox: { x: 0, y: 0, w: 100, h: 100 } } };
    const out = run([char(1)], { 1: fakeImage('t', { frame }) });
    expect(out[0]?.bodyHeight).toBe(100);
  });

  it('skips dead, benched and image-less characters', () => {
    const chars = [char(0, EntityFlag.dead), char(1, EntityFlag.benched), char(2), char(4)];
    const out = run(chars, { 0: fakeImage('t'), 1: fakeImage('t'), 4: fakeImage('t') });
    expect(out.map((o) => o.id)).toEqual([4]);
  });

  it('rounds slot values and indexes the slot by id modulo 64 (boundary)', () => {
    const s = slots();
    s.back[1] = 0.12345;
    s.mRot[1] = 0.12345;
    s.mOy[1] = 1.23456;
    s.mAlpha[1] = 0.5555;
    const d = depth();
    d.z[1] = 3.14159;
    d.dolly[1] = 1.23456;
    const out = run([char(65)], { 65: fakeImage('t') }, s, d);
    expect(out[0]).toMatchObject({ back: 0.12, motifRot: 0.123, motifOy: 1.235, motifAlpha: 0.556, depth: 3.14, dolly: 1.235 });
  });

  it('degenerate: empty view yields no entries', () => {
    expect(run([], {})).toEqual([]);
  });
});
