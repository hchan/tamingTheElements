import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { posePivot } from './pose-layer-types';
import type { Pose } from './pose-math';

interface StubImage {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  alpha: number;
  setScale(x: number, y: number): void;
  setRotation(r: number): void;
  setPosition(x: number, y: number): void;
  setAlpha(a: number): void;
}

function stub(x: number, y: number): StubImage {
  const img: StubImage = {
    x,
    y,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    alpha: 1,
    setScale(sx, sy) {
      img.scaleX = sx;
      img.scaleY = sy;
    },
    setRotation(r) {
      img.rotation = r;
    },
    setPosition(px, py) {
      img.x = px;
      img.y = py;
    },
    setAlpha(a) {
      img.alpha = a;
    },
  };
  return img;
}

const pose = (o: Partial<Pose> = {}): Pose => ({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1, ...o });
function run(img: StubImage, fx: number, fy: number, p: Pose): void {
  posePivot(img as unknown as Phaser.GameObjects.Image, fx, fy, p);
}

describe('posePivot', () => {
  it('rotation 0 and unit scale keeps the image put apart from the offset', () => {
    const img = stub(10, 20);
    run(img, 50, 60, pose({ ox: 3, oy: -4 }));
    expect(img.x).toBeCloseTo(13, 9);
    expect(img.y).toBeCloseTo(16, 9);
    expect(img.rotation).toBe(0);
    expect(img.alpha).toBe(1);
  });

  it('a 90 degree rotation turns the offset from the feet point a quarter turn', () => {
    const img = stub(10, 0);
    run(img, 0, 0, pose({ rot: 90 }));
    expect(img.rotation).toBeCloseTo(Math.PI / 2, 9);
    expect(img.x).toBeCloseTo(0, 9);
    expect(img.y).toBeCloseTo(10, 9);
  });

  it('a non-unit scale scales the offset from the feet and multiplies scale and alpha', () => {
    const img = stub(10, -20);
    img.scaleX = 2;
    img.scaleY = 3;
    img.alpha = 0.8;
    run(img, 5, 5, pose({ sx: 2, sy: 0.5, alpha: 0.5 }));
    expect(img.scaleX).toBe(4);
    expect(img.scaleY).toBe(1.5);
    expect(img.x).toBeCloseTo(15, 9);
    expect(img.y).toBeCloseTo(-7.5, 9);
    expect(img.alpha).toBeCloseTo(0.4, 9);
  });
});
