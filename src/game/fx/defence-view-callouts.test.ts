import { describe, expect, it } from 'vitest';
import { SimEventKind, SnagEvent } from '@core/index';
import { CHIP_RECTS_KEY, POP_RECTS_KEY } from '../hud/arcade-hud';
import { PARRY_WORD, ROOTED_WORD } from './defence-fx';
import { ev, mount } from './defence-view-rig';

/** The call-out Text for `word` (its y is the bottom edge). */
const calloutY = (m: ReturnType<typeof mount>, word: string): number => {
  const t = m.made.find((o) => o.kind === 'text' && o.text === word);
  if (!t) throw new Error(`no ${word} text`);
  return t.y;
};

describe('defence view: call-outs stay clear of the white pops', () => {
  const parry = (m: ReturnType<typeof mount>): void => {
    m.feed(100, [ev(SimEventKind.parried, 100, 7, { target: 0, attacker: 1, reflected: 0 })]);
    m.frame();
  };
  it('anchors above the drawn (scaled) head, not the sim box: an 80 px fighter at y 300 gives a bottom of 150', () => {
    const m = mount();
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeCloseTo(149.05, 1);
  });
  it('a taller fighter never gets a lower call-out than the sim-box anchor gave', () => {
    const m = mount();
    const c = m.chars[0];
    if (c) { c.h = 200; c.y = 300; }
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeLessThanOrEqual(300 - 66 - 4);
  });
  it('lifts to 8 px above a pop it would cover, ignores a far one, and ratchets (never drops back)', () => {
    const m = mount();
    m.reg.set(POP_RECTS_KEY, [{ x: 150, y: 100, w: 200, h: 40 }, { x: 900, y: 100, w: 100, h: 40 }]);
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBe(92);
    m.reg.set(POP_RECTS_KEY, []);
    m.feed(101);
    m.frame();
    expect(calloutY(m, PARRY_WORD)).toBeLessThanOrEqual(92);
  });
  it('a pop elsewhere leaves the anchor alone', () => {
    const m = mount();
    m.reg.set(POP_RECTS_KEY, [{ x: 900, y: 100, w: 100, h: 40 }]);
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeCloseTo(149.05, 1);
  });
  it('with a camera, stays under the HUD ceiling (132 at the floor) and under a status chip', () => {
    const m = mount(false, true);
    const c = m.chars[0];
    if (c) c.y = 200;
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeGreaterThanOrEqual(132);
    const n = mount(false, true);
    const d = n.chars[0];
    if (d) d.y = 200;
    n.reg.set(CHIP_RECTS_KEY, [[{ x: 180, y: 100, w: 120, h: 40 }], []]);
    parry(n);
    expect(calloutY(n, PARRY_WORD)).toBeGreaterThanOrEqual(144 + 30);
  });
  it('slides sideways within 120 px, keeping the margin, when the ceiling leaves no room above a pop', () => {
    const m = mount(false, true);
    const c = m.chars[0];
    if (c) c.y = 200;
    m.reg.set(POP_RECTS_KEY, [{ x: 180, y: 110, w: 120, h: 60 }]);
    parry(m);
    const t = m.made.find((o) => o.kind === 'text' && o.text === PARRY_WORD);
    expect(t).toMatchObject({ kind: 'text', text: PARRY_WORD });
    expect(Math.abs((t?.x ?? 0) - 240)).toBeLessThanOrEqual(120);
    expect(t?.x ?? 0).toBeGreaterThanOrEqual(16 + 60);
  });
  it('without cameras placement still works, and a new round clears the lift', () => {
    const m = mount();
    m.reg.set(POP_RECTS_KEY, [{ x: 150, y: 100, w: 200, h: 40 }]);
    parry(m);
    m.reg.set(POP_RECTS_KEY, []);
    m.feed(200, [ev(SimEventKind.roundStarted, 200, 0)]);
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeCloseTo(149.05, 1);
  });
});

describe('defence view: call-out easing, reduced motion and dimming', () => {
  const rooted = (m: ReturnType<typeof mount>, tick: number): void => {
    m.feed(tick, [ev(SimEventKind.snag, tick, 0, { id: 1, reason: SnagEvent.rooted })]);
  };
  const word = (m: ReturnType<typeof mount>, w: string): ReturnType<typeof mount>['made'][number] => {
    const t = m.made.find((o) => o.kind === 'text' && o.text === w);
    if (!t) throw new Error('no ' + w);
    return t;
  };
  it('snaps on the spawn frame, then a lift that appears later eases up over several frames', () => {
    const m = mount();
    rooted(m, 100);
    m.frame();
    const y0 = word(m, ROOTED_WORD).y;
    m.reg.set(POP_RECTS_KEY, [{ x: 600, y: y0 - 60, w: 400, h: 80 }]);
    m.frame();
    const y1 = word(m, ROOTED_WORD).y;
    expect(y1).toBeLessThan(y0);
    for (let k = 0; k < 8; k++) m.frame();
    const y2 = word(m, ROOTED_WORD).y;
    expect(y2).toBeLessThan(y1);
    expect(Math.abs(y2 - (y0 - 68))).toBeLessThan(3);
  });
  it('reduced motion: a later gold pop dims a placed call-out and does not move it', () => {
    const m = mount(true);
    rooted(m, 100);
    m.frame();
    const t = word(m, ROOTED_WORD);
    const y0 = t.y;
    const x0 = t.x;
    m.reg.set(POP_RECTS_KEY, [{ x: x0 - 60, y: y0 - 40, w: 120, h: 50 }]);
    m.frame();
    m.frame();
    expect(t.y).toBe(y0);
    expect(t.x).toBe(x0);
    expect(t.alpha).toBeLessThanOrEqual(0.4);
  });
  it('a new round clears the eased state: the next call-out starts at its natural spot', () => {
    const m = mount();
    m.reg.set(POP_RECTS_KEY, [{ x: 600, y: 100, w: 400, h: 80 }]);
    rooted(m, 100);
    m.frame();
    m.reg.set(POP_RECTS_KEY, []);
    m.feed(200, [ev(SimEventKind.roundStarted, 200, 0)]);
    rooted(m, 200);
    m.frame();
    expect(word(m, ROOTED_WORD).y).toBeCloseTo(150, 0);
  });
});
