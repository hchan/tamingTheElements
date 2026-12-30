import { describe, expect, it } from 'vitest';
import { isHeroLessonDone, markHeroLessonDone } from './hero-lesson-done';

function mem(initial?: string): { get: () => string | null; s: Pick<Storage, 'getItem' | 'setItem'> } {
  let v: string | null = initial ?? null;
  return { get: () => v, s: { getItem: () => v, setItem: (_k, x) => { v = x; } } };
}

describe('hero lesson done', () => {
  it('defaults to not done and records ids independently', () => {
    const { s } = mem();
    expect(isHeroLessonDone('fiara', s)).toBe(false);
    markHeroLessonDone('fiara', s);
    expect(isHeroLessonDone('fiara', s)).toBe(true);
    expect(isHeroLessonDone('treenoc', s)).toBe(false);
  });

  it('does not duplicate an id', () => {
    const m = mem();
    markHeroLessonDone('a', m.s);
    markHeroLessonDone('a', m.s);
    markHeroLessonDone('b', m.s);
    expect(JSON.parse(m.get() ?? '[]')).toEqual(['a', 'b']);
  });

  it('treats corrupt or non-array storage as empty and ignores non-string entries', () => {
    expect(isHeroLessonDone('a', mem('{oops').s)).toBe(false);
    expect(isHeroLessonDone('a', mem('{"a":1}').s)).toBe(false);
    expect(isHeroLessonDone('a', mem('[1,"a",null]').s)).toBe(true);
    expect(isHeroLessonDone('1', mem('[1]').s)).toBe(false);
    const m = mem('[1,"a",null]');
    markHeroLessonDone('b', m.s);
    expect(JSON.parse(m.get() ?? '[]')).toEqual(['a', 'b']);
  });

  it('survives a throwing or missing store', () => {
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(isHeroLessonDone('a', bad)).toBe(false);
    expect(() => { markHeroLessonDone('a', bad); }).not.toThrow();
    expect(() => { markHeroLessonDone('a', undefined); }).not.toThrow();
    // With storage blocked the mark is held by the page, like the other flags.
    expect(isHeroLessonDone('a', undefined)).toBe(true);
  });
});
