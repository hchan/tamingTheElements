import { describe, expect, it } from 'vitest';
import { elementMark } from '../hud/element-mark';
import { AMBIENT_WORDS } from '../hud/ambient-badge';
import { ARENA_SHAPES, LESSONS } from '@ui/screens/help-guide';

/** Help's words for what the fight draws (help-screens-truth-check-1224). */
describe('help arena and sky words match the fight', () => {
  it('names each element mark the shape it is drawn as', () => {
    const air = elementMark('air', 10);
    const dark = elementMark('void', 10);
    expect([elementMark('fire', 10), elementMark('water', 10), elementMark('earth', 10)].map((m) => (m.kind === 'poly' ? m.pts.length / 2 : m.kind))).toEqual([3, 'circle', 4]);
    expect(air.kind === 'lines' && air.runs.length).toBe(2);
    expect(dark.kind === 'poly' && dark.hole !== undefined).toBe(true);
    expect(ARENA_SHAPES).toBe('Fire is a triangle, water a circle, earth a square, air two zigzags, Eternal Void a hollow diamond.');
  });

  it('calls the moving air of the sky by the word on the SKY badge', () => {
    const text = LESSONS.find((l) => l.title === 'Changing sky')?.text ?? '';
    expect(text).toContain(`${AMBIENT_WORDS.wind.toLowerCase()} pushes shots`);
    expect(text).not.toMatch(/gale/i);
  });
});
