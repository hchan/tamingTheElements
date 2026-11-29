import { describe, expect, it } from 'vitest';
import { CcTracker, makeRead } from '../fx/cc-fx';
import { shareCcTracker } from '../fx/cc-share';
import { FROZEN_TINT } from './character-view-parts';
import { PoseCc } from './pose-cc';
import { CC_DOWNED_ROT, CC_ROT_MAX } from './cc-pose';
import { resetPose } from './pose-math';
import { char, rig, FakeImage } from './pose-layer-test-kit';

class TintImage extends FakeImage {
  tint: number | undefined;
  override setTint(c?: number): this { this.tint = c; return this; }
  override clearTint(): this { this.tint = undefined; return this; }
}

function setup(): { cc: PoseCc; t: CcTracker; img: TintImage } {
  const { scene } = rig();
  const t = new CcTracker(8);
  shareCcTracker(scene, t);
  return { cc: new PoseCc(scene), t, img: new TintImage() };
}
const fresh = (): ReturnType<typeof resetPose> => resetPose({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 });

describe('PoseCc wiring', () => {
  it('does nothing without a shared tracker', () => {
    const { scene } = rig();
    const cc = new PoseCc(scene);
    const p = fresh();
    const img = new TintImage();
    cc.apply(p, img as never, char({ id: 1 }), 1, 0, false);
    expect(p).toEqual(fresh());
    expect(img.tint).toBeUndefined();
  });

  it('iced gets the frost tint and loses it when the status ends', () => {
    const { cc, t, img } = setup();
    const r = { ...makeRead(), icedLeft: 30 };
    t.update(1, 10, r);
    cc.apply(fresh(), img as never, char({ id: 1 }), 1, 0, false);
    expect(img.tint).toBe(FROZEN_TINT);
    t.update(1, 11, { ...r, icedLeft: 0 });
    cc.apply(fresh(), img as never, char({ id: 1 }), 1, 0, false);
    expect(img.tint).toBeUndefined();
  });

  it('downed lies sunk and tipped, held still, with no tint', () => {
    const { cc, t, img } = setup();
    const r = { ...makeRead(), downedLeft: 60 };
    for (let k = 0; k < 20; k++) t.update(1, 10 + k, r);
    const p = fresh();
    cc.apply(p, img as never, char({ id: 1 }), 1, 0, false);
    expect(p.oy).toBeGreaterThan(5);
    expect(Math.abs(p.rot)).toBeGreaterThan(CC_ROT_MAX);
    expect(img.tint).toBeUndefined();
  });

  it('downed tip exceeds the generic clamp and is gone after release', () => {
    const { cc, t, img } = setup();
    for (let k = 0; k < 20; k++) t.update(1, 10 + k, { ...makeRead(), downedLeft: 60 });
    const p = fresh();
    cc.apply(p, img as never, char({ id: 1 }), 1, 0, false);
    expect(Math.abs(p.rot)).toBeGreaterThanOrEqual(CC_DOWNED_ROT * 0.9);
    for (let k = 0; k < 60; k++) t.update(1, 40 + k, makeRead());
    const q = fresh();
    cc.apply(q, img as never, char({ id: 1 }), 1, 0, false);
    expect(Math.abs(q.rot)).toBeLessThanOrEqual(CC_ROT_MAX);
  });

  it('a release beat poses the body after the hold ends', () => {
    const { cc, t, img } = setup();
    for (let k = 0; k < 10; k++) t.update(1, 10 + k, { ...makeRead(), downedLeft: 60 });
    t.update(1, 20, makeRead());
    const st = t.state(1);
    expect(st.release).not.toBe('none');
    const p = fresh();
    cc.apply(p, img as never, char({ id: 1 }), 1, 0, false);
    expect(Math.abs(p.rot) + Math.abs(p.oy) + Math.abs(p.ox) + Math.abs(1 - p.alpha)).toBeGreaterThan(0);
  });
});
