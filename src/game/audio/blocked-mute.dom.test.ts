/** With localStorage blocked, mute must still hold from one fight to the next. */
import { describe, expect, it } from 'vitest';
import { createArenaAudio, readMuted } from './arena-audio';

type Deps = Parameters<typeof createArenaAudio>[0];

describe('mute with no localStorage', () => {
  it('keeps mute from one fight to the next', () => {
    const ctx = {
      state: 'suspended',
      destination: {},
      createGain: () => ({ gain: { value: 1 }, connect: () => undefined }),
      createBufferSource: () => ({}),
      resume: () => Promise.resolve(),
    } as unknown as Deps['ctx'];
    const gestures = { addEventListener: () => undefined, removeEventListener: () => undefined };
    const first = createArenaAudio({ ctx, buffer: () => undefined, gestures });
    first?.audio.setMuted(true);
    first?.dispose();
    expect(readMuted(undefined)).toBe(true);
  });
});
