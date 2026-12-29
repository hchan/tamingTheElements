import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { gradedTexture } from './action-bar';

const asScene = (stub: object): Phaser.Scene => stub as Phaser.Scene;

describe('gradedTexture', () => {
  it('returns the original key when the source has no canvas path, and reuses an existing graded copy', () => {
    const none = asScene({ textures: { exists: () => false, get: () => ({}) } });
    expect(gradedTexture(none, 'abilities')).toBe('abilities');
    const have = asScene({ textures: { exists: (k: string) => k === 'abilities~grim' } });
    expect(gradedTexture(have, 'abilities')).toBe('abilities~grim');
  });
});
