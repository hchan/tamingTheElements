import { describe, expect, it } from 'vitest';
import { freshPadHit } from './pad-bindings-section';

describe('freshPadHit', () => {
  it('reports no hit when nothing is pressed', () => {
    expect(freshPadHit(new Set(), new Set())).toEqual({ hit: undefined, ignore: new Set() });
  });

  it('does not count a button held since capture began', () => {
    const r = freshPadHit(new Set([0]), new Set([0]));
    expect(r.hit).toBeUndefined();
    expect(r.ignore).toEqual(new Set([0]));
  });

  it('counts a newly pressed button as fresh', () => {
    expect(freshPadHit(new Set(), new Set([3])).hit).toBe(3);
  });

  it('counts a new button while another is still held from the start', () => {
    const r = freshPadHit(new Set([0]), new Set([0, 4]));
    expect(r.hit).toBe(4);
    expect(r.ignore).toEqual(new Set([0]));
  });

  it('counts a button pressed again after it was released', () => {
    let ignore: ReadonlySet<number> = new Set([2]);
    let r = freshPadHit(ignore, new Set());
    expect(r.hit).toBeUndefined();
    expect(r.ignore.size).toBe(0);
    ignore = r.ignore;
    r = freshPadHit(ignore, new Set([2]));
    expect(r.hit).toBe(2);
  });

  it('does not mutate its inputs', () => {
    const ignore = new Set([1]);
    const held = new Set([2]);
    freshPadHit(ignore, held);
    expect(ignore).toEqual(new Set([1]));
    expect(held).toEqual(new Set([2]));
  });
});
