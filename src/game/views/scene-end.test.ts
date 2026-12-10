import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { onSceneEnd } from './scene-end';

describe('onSceneEnd', () => {
  it('registers one shutdown and one destroy listener, both calling off', () => {
    const calls: Array<[string, () => void]> = [];
    const events = {
      once(name: string, fn: () => void) {
        calls.push([name, fn]);
        return events;
      },
    };
    const off = vi.fn();
    onSceneEnd({ events } as unknown as Pick<Phaser.Scene, 'events'>, off);
    expect(calls.map(([n]) => n)).toEqual(['shutdown', 'destroy']);
    for (const [, fn] of calls) fn();
    expect(off).toHaveBeenCalledTimes(2);
  });
});
