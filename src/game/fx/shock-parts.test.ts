import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { KO_SPLIT_MS, KO_WASH_MS, POP_MS, POP_POOL, SUPER_NUMBER_MERGE_MS, SUPER_NUMBER_MERGE_PX, SUPER_NUMBER_MS, SUPER_NUMBER_POOL, popStaggerY, superNumberSize } from './hit-feel';
import { collectRects, drawRings, mergePop, mergeSuper, popY, startPop, startSuper, stepFlash, stepNums, stepPops, stepSplit, stepWash } from './shock-parts';
import type { Cursor, Num, Pop, Rect, Ring } from './shock-parts';

/** A fake Text that records what the code set on it. */
class FakeText {
  x = 0;
  y = 0;
  alpha = 1;
  visible = true;
  scale = 1;
  content = '';
  fontSize = 0;
  displayWidth = 100;
  displayHeight = 40;
  originX = 0.5;
  originY = 0.5;
  setText(s: string): this {
    this.content = s;
    return this;
  }
  setFontSize(n: number): this {
    this.fontSize = n;
    return this;
  }
  setVisible(v: boolean): this {
    this.visible = v;
    return this;
  }
  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }
  setScale(s: number): this {
    this.scale = s;
    return this;
  }
  setAlpha(a: number): this {
    this.alpha = a;
    return this;
  }
}
const asText = (t: FakeText): Phaser.GameObjects.Text => t as unknown as Phaser.GameObjects.Text;
const fake = (t: Phaser.GameObjects.Text | undefined): FakeText => t as unknown as FakeText;

/** A scene whose `add.text(...)` returns chainable FakeTexts and counts them. */
function fakeScene(): { scene: Phaser.Scene; texts: FakeText[] } {
  const texts: FakeText[] = [];
  const mk = (): FakeText => {
    const t = new FakeText();
    texts.push(t);
    const chain = t as unknown as { setOrigin(): FakeText; setDepth(): FakeText };
    chain.setOrigin = () => t;
    chain.setDepth = () => t;
    return t;
  };
  const scene = { scale: { width: 1280, height: 720 }, add: { text: mk } } as unknown as Phaser.Scene;
  return { scene, texts };
}

const num = (o: Partial<Num> = {}): Num => ({ text: asText(new FakeText()), x: 0, y: 0, size: 44, amount: 10, fraction: 0.1, age: 0, reduced: false, live: true, ...o });
const pop = (o: Partial<Pop> = {}): Pop => ({ text: asText(new FakeText()), x: 0, y: 0, amount: 5, size: 38, age: 0, live: true, ...o });

describe('shock parts: popY', () => {
  it('floats up 14 px in the first 120 ms and 26 px more over the whole pop', () => {
    expect(popY(pop({ y: 100, age: 0 }))).toBe(100);
    expect(popY(pop({ y: 100, age: 120 }))).toBeCloseTo(100 - 14 - 26 * (120 / POP_MS), 6);
    expect(popY(pop({ y: 100, age: POP_MS }))).toBeCloseTo(100 - 14 - 26, 6);
  });
});

describe('shock parts: collectRects', () => {
  it('lists live visible items, honours the origin, ignores faint, hidden and dead ones, and trims the reused array', () => {
    const faint = new FakeText();
    faint.alpha = 0.05;
    const dim = new FakeText();
    dim.alpha = 0.3;
    dim.x = 0;
    dim.y = 0;
    const hidden = new FakeText();
    hidden.visible = false;
    const shown = new FakeText();
    shown.x = 200;
    shown.y = 300;
    const out: Rect[] = [{ x: 1, y: 1, w: 1, h: 1 }, { x: 2, y: 2, w: 2, h: 2 }, { x: 3, y: 3, w: 3, h: 3 }];
    const first = out[0];
    collectRects([pop({ text: asText(shown) }), pop({ text: asText(dim) }), pop({ text: asText(faint) }), pop({ text: asText(new FakeText()), live: false })], [num({ text: asText(hidden) })], out);
    expect(out).toEqual([{ x: 150, y: 280, w: 100, h: 40 }, { x: -50, y: -20, w: 100, h: 40 }]); // alpha 0.3 still counts
    expect(out[0]).toBe(first); // entries are reused, not reallocated
  });

  it('includes gold numbers after pops', () => {
    const n = new FakeText();
    n.x = 10;
    const out: Rect[] = [];
    collectRects([pop()], [num({ text: asText(n) })], out);
    expect(out).toHaveLength(2);
    expect(out[1]?.x).toBe(-40);
  });
});

describe('shock parts: wash and split steppers', () => {
  const filter = () => {
    const log: string[] = [];
    return { log, f: { active: true, colorMatrix: { reset: () => log.push('reset'), saturate: (v: number) => log.push(`sat${v.toFixed(3)}`) } } };
  };
  it('the wash desaturates while it runs and switches the filter off at KO_WASH_MS', () => {
    const { f, log } = filter();
    const age = stepWash(f, 0, 60);
    expect(age).toBe(60);
    expect(f.active).toBe(true);
    expect(log).toEqual(['reset', 'sat-0.350']); // half of the 0.7 peak, halfway up the 120 ms rise
    expect(stepWash(f, KO_WASH_MS - 10, 10)).toBe(-1);
    expect(f.active).toBe(false);
  });
  it('the split sets its amount, then zeroes it and goes inactive at KO_SPLIT_MS', () => {
    const split = { amount: 0, active: true } as Parameters<typeof stepSplit>[0];
    expect(stepSplit(split, 0, 20)).toBe(20);
    expect(split.amount).toBeGreaterThan(0);
    expect(stepSplit(split, KO_SPLIT_MS - 1, 5)).toBe(-1);
    expect(split.amount).toBe(0);
    expect(split.active).toBe(false);
  });
});

describe('shock parts: drawRings', () => {
  function gfx() {
    const calls: string[] = [];
    const g = {
      clear: () => (calls.push('clear'), g),
      lineStyle: (w: number, c: number, a: number) => (calls.push(`style ${w.toFixed(2)} ${c.toString(16)} ${a.toFixed(3)}`), g),
      strokeCircle: (x: number, y: number, r: number) => (calls.push(`circle ${String(x)} ${String(y)} ${r.toFixed(1)}`), g),
    };
    return { calls, g: g as unknown as Phaser.GameObjects.Graphics };
  }
  it('clears, then strokes three circles per ring: element halo, warm core, element line', () => {
    const { calls, g } = gfx();
    const rings: Ring[] = [{ x: 50, y: 60, color: 0x3366ff, weight: 4, age: 0 }];
    drawRings(g, rings, 10);
    expect(calls[0]).toBe('clear');
    expect(calls.filter((c) => c.startsWith('circle'))).toHaveLength(3);
    const styles = calls.filter((c) => c.startsWith('style'));
    expect(styles[0]).toContain(' 3366ff ');
    expect(styles[1]).toContain(' e8dcc4 ');
    expect(styles[2]).toContain(' 3366ff ');
    expect(rings[0]?.age).toBe(10);
    const w = (s: string | undefined) => Number(s?.split(' ')[1]);
    const a = (s: string | undefined) => Number(s?.split(' ')[3]);
    // exact widths: ring age 10 of 420 ms at KO weight 4
    expect(w(styles[0])).toBeCloseTo(w(styles[2]) * (3 / 0.7), 0);
    // halo is wider and fainter than the line
    expect(w(styles[0])).toBeGreaterThan(w(styles[2]));
    expect(a(styles[0])).toBeLessThan(a(styles[2]));
  });
  it('drops finished rings and redraws only the survivors', () => {
    const { calls, g } = gfx();
    const rings: Ring[] = [{ x: 1, y: 1, color: 1, weight: 2, age: 400 }, { x: 2, y: 2, color: 2, weight: 2, age: 0 }];
    drawRings(g, rings, 30); // first passes 420 ms RING_MS
    expect(rings.map((r) => r.x)).toEqual([2]);
    expect(calls.filter((c) => c.startsWith('circle'))).toHaveLength(3);
    expect(calls.some((c) => c.startsWith('circle 2 2'))).toBe(true);
  });
});

describe('shock parts: stepNums and stepPops', () => {
  it('stepNums animates live numbers, retires old ones and reports whether any is live', () => {
    const a = num({ x: 10, y: 100 });
    const b = num({ x: 20, y: 100, age: SUPER_NUMBER_MS - 5 });
    const dead = num({ live: false, age: 0 });
    expect(stepNums([a, b, dead], 10)).toBe(true);
    expect(a.age).toBe(10);
    expect(fake(a.text).y).toBeLessThan(100); // rising
    expect(b.live).toBe(false);
    expect(fake(b.text).visible).toBe(false);
    expect(dead.age).toBe(0);
    expect(stepNums([b, dead], 10)).toBe(false);
  });
  it('stepPops fades by cutFade and retires pops at POP_MS', () => {
    const p = pop({ y: 200, age: 0 });
    const old = pop({ age: POP_MS - 1 });
    expect(stepPops([p, old], 10, (q) => (q === p ? 0.5 : 1))).toBe(true);
    const t = fake(p.text);
    expect(t.alpha).toBeCloseTo(0.5, 6); // popFrame alpha 1 early on, times cutFade
    expect(t.y).toBe(popY(p));
    expect(old.live).toBe(false);
    expect(fake(old.text).visible).toBe(false);
  });
});

describe('shock parts: gold numbers', () => {
  it('mergeSuper merges a young nearby number (amount and fraction add, size regrows) and nothing else', () => {
    const n = num({ x: 100, y: 100, amount: 20, fraction: 0.05, age: 599 });
    expect(mergeSuper([n], 239, 100, 30, 0.1)).toBe(true);
    expect(n.amount).toBe(50);
    expect(n.fraction).toBeCloseTo(0.15, 9);
    expect(n.size).toBe(superNumberSize(0.15));
    const t = fake(n.text);
    expect(t.content).toBe('50');
    expect(t.fontSize).toBe(n.size);
  });
  it('mergeSuper refuses when too old, too far, or dead; the edge just inside merges', () => {
    expect(mergeSuper([num({ age: SUPER_NUMBER_MERGE_MS })], 0, 0, 1, 0.1)).toBe(false);
    expect(mergeSuper([num({ x: SUPER_NUMBER_MERGE_PX })], 0, 0, 1, 0.1)).toBe(false);
    expect(mergeSuper([num({ y: -SUPER_NUMBER_MERGE_PX })], 0, 0, 1, 0.1)).toBe(false);
    expect(mergeSuper([num({ live: false })], 0, 0, 1, 0.1)).toBe(false);
    expect(mergeSuper([num({ age: SUPER_NUMBER_MERGE_MS - 1 })], 0, 0, 1, 0.1)).toBe(true);
    expect(mergeSuper([num({ x: SUPER_NUMBER_MERGE_PX - 1 })], 0, 0, 1, 0.1)).toBe(true);
    expect(mergeSuper([num({ y: -(SUPER_NUMBER_MERGE_PX - 1) })], 0, 0, 1, 0.1)).toBe(true);
  });
  it('startSuper fills the pool lazily, then recycles in ring order', () => {
    const { scene, texts } = fakeScene();
    const nums: Num[] = [];
    const cur: Cursor = { next: 0 };
    for (let i = 0; i < SUPER_NUMBER_POOL; i++) expect(startSuper(scene, nums, cur, i, 0, 10 + i, 0.3, false)).toBe(true);
    expect(texts).toHaveLength(SUPER_NUMBER_POOL);
    expect(cur.next).toBe(0); // wrapped
    expect(startSuper(scene, nums, cur, 99, 5, 77.6, 0, true)).toBe(true);
    expect(texts).toHaveLength(SUPER_NUMBER_POOL); // no new text
    expect(nums[0]).toMatchObject({ x: 99, y: 5, amount: 77.6, size: superNumberSize(0), age: 0, reduced: true, live: true });
    expect(fake(nums[0]?.text).content).toBe('78');
    expect(nums[1]?.x).toBe(1);
    expect(cur.next).toBe(1);
    expect(nums[2]?.size).toBe(92); // fraction 0.3 is the biggest
  });
});

describe('shock parts: damage pops', () => {
  it('mergePop grows a young nearby pop, caps its size at 76 and pulls its age back to 40', () => {
    const p = pop({ x: 0, y: 0, amount: 10, size: 40, age: 300 });
    expect(mergePop([p], 100, -100, 5, 44)).toBe(true);
    expect(p.amount).toBe(15);
    expect(p.size).toBe(48); // max(40,44)+4
    expect(p.age).toBe(40);
    expect(fake(p.text).content).toBe('15');
    const big = pop({ size: 74 });
    mergePop([big], 0, 0, 1, 70);
    expect(big.size).toBe(76);
    const young = pop({ age: 10 });
    mergePop([young], 0, 0, 1, 38);
    expect(young.age).toBe(10); // never ages forward
  });
  it('mergePop refuses an old, far or dead pop', () => {
    expect(mergePop([pop({ age: 420 })], 0, 0, 1, 38)).toBe(false);
    expect(mergePop([pop({ x: 110 })], 0, 0, 1, 38)).toBe(false);
    expect(mergePop([pop({ live: false })], 0, 0, 1, 38)).toBe(false);
  });
  it('startPop fills then recycles the pool, shows at least 1, and staggers above live neighbours', () => {
    const { scene, texts } = fakeScene();
    const pops: Pop[] = [];
    const cur: Cursor = { next: 0 };
    expect(startPop(scene, pops, cur, 500, 300, 0.2, 38)).toBe(true);
    expect(fake(pops[0]?.text).content).toBe('1');
    expect(pops[0]?.y).toBe(300); // nobody near
    expect(startPop(scene, pops, cur, 520, 300, 9, 44)).toBe(true);
    expect(pops[1]?.y).toBe(300 + popStaggerY(1));
    expect(startPop(scene, pops, cur, 540, 300, 9, 44)).toBe(true);
    expect(pops[2]?.y).toBe(300 + popStaggerY(2));
    for (let i = 3; i < POP_POOL; i++) startPop(scene, pops, cur, i * 1000, 0, 5, 38);
    expect(texts).toHaveLength(POP_POOL);
    expect(cur.next).toBe(0);
    expect(startPop(scene, pops, cur, 1, 1, 5, 38)).toBe(true);
    expect(texts).toHaveLength(POP_POOL);
    expect(pops[0]).toMatchObject({ x: 1, y: 1, age: 0, live: true });
  });
});

describe('shock parts: stepFlash', () => {
  it('sets alpha and visibility while it runs and returns -1 when it ends; tolerates no rect', () => {
    const calls: string[] = [];
    const rect = { setAlpha: (a: number) => (calls.push(`a${String(a > 0)}`), rect), setVisible: (v: boolean) => (calls.push(`v${String(v)}`), rect) } as unknown as Phaser.GameObjects.Rectangle;
    expect(stepFlash(rect, 0, 16)).toBe(16);
    expect(calls).toEqual(['atrue', 'vtrue']);
    expect(stepFlash(rect, 5000, 16)).toBe(-1);
    expect(calls.slice(2)).toEqual(['afalse', 'vfalse']);
    expect(stepFlash(undefined, 0, 16)).toBe(16);
  });
});
