import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAMERA_MARGIN, CAMERA_ZOOM_MIN } from '../../src/game/fx/arena-camera';

const doc = readFileSync('docs/ARCHITECTURE.md', 'utf8').replace(/\s+/g, ' ');

describe('ARCHITECTURE.md pan camera line', () => {
  it('states the real zoom floor', () => {
    expect(CAMERA_ZOOM_MIN).toBeCloseTo(0.667, 3);
    expect(doc).toContain('floor of 1280/1920 (about 0.67');
    expect(doc).not.toContain('floor of 0.8');
  });

  it('states the real margin', () => {
    expect(CAMERA_MARGIN).toBe(160);
    expect(doc).toContain('160 px margin');
  });
});
