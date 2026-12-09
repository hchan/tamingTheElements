import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Read the constants from the source text: importing src/game/fx/arena-camera would pull DOM-typed code into tests/ (see no-dom-imports-in-tests).
const src = readFileSync('src/game/fx/arena-camera.ts', 'utf8');
const CAMERA_MARGIN = Number(/export const CAMERA_MARGIN = (\d+);/.exec(src)?.[1]);
const CAMERA_ZOOM_MIN = 1280 / 1920;
const doc = readFileSync('docs/ARCHITECTURE.md', 'utf8').replace(/\s+/g, ' ');

describe('ARCHITECTURE.md pan camera line', () => {
  it('states the real zoom floor', () => {
    expect(src).toContain('export const CAMERA_ZOOM_MIN = 1280 / 1920;');
    expect(doc).toContain('floor of 1280/1920 (about 0.67');
    expect(doc).not.toContain('floor of 0.8');
  });

  it('states the real margin', () => {
    expect(CAMERA_MARGIN).toBe(160);
    expect(doc).toContain('160 px margin');
  });
});
