import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { createSceneAudio } from './arena-setup';

describe('createSceneAudio with blocked storage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not throw when reading window.localStorage throws SecurityError', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const scene = { sound: {}, cache: { audio: { get: () => undefined } } } as unknown as Phaser.Scene;
    expect(() => createSceneAudio(scene)).not.toThrow();
  });
});
