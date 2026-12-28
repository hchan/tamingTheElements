import { describe, expect, it } from 'vitest';
import { HEADER_H } from './bar-groups';
import { BAR_Y } from './action-bar';
import { publishBarLift } from './touch-overlay';

// The first-fight card sits above the bar; in a small picture only the bar knows how high it reaches.
function canvas(width: number, height: number): { el: Parameters<typeof publishBarLift>[3]; vars: Map<string, string> } {
  const vars = new Map<string, string>();
  const style = { getPropertyValue: (n: string) => vars.get(n) ?? '', setProperty: (n: string, v: string) => vars.set(n, v) } as unknown as CSSStyleDeclaration;
  return { el: { getBoundingClientRect: () => ({ width, height }), parentElement: { style } }, vars };
}

describe('publishBarLift', () => {
  it('reports the usual bar as 95 px of a 1280x720 picture, group titles included', () => {
    const c = canvas(1280, 720);
    publishBarLift('--bar-lift', [{ y: BAR_Y + 1 }], HEADER_H, c.el);
    expect(c.vars.get('--bar-lift')).toBe('95px');
  });

  it('reports the highest row of a wrapped bar, in CSS px of the picture, also in the wide view', () => {
    const c = canvas(500, 281.25);
    publishBarLift('--bar-lift', [{ y: 596 }, { y: 457 }], HEADER_H, c.el);
    expect(c.vars.get('--bar-lift')).toBe('108.98px');
    const wide = canvas(2000, 720);
    publishBarLift('--mirror-lift', [{ y: 567 }], 0, wide.el);
    expect(wide.vars.get('--mirror-lift')).toBe('153px');
  });

  it('keeps what it said while there is nothing to measure', () => {
    const c = canvas(0, 0);
    publishBarLift('--bar-lift', [{ y: 600 }], HEADER_H, c.el);
    publishBarLift('--bar-lift', [], HEADER_H, canvas(1280, 720).el);
    expect(c.vars.size).toBe(0);
  });
});
