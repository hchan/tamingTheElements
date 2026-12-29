import { describe, expect, it } from 'vitest';
import { MUTE_STORAGE_KEY } from './arena-audio';
import { SFX_MUTE_KEY } from '../platform/mute-key';
import { SFX_MUTE_KEY as REEXPORT } from './sfx';

describe('SFX_MUTE_KEY', () => {
  // Players' saved mute choice lives under this exact localStorage key; renaming it silently unmutes everyone.
  it('keeps the persisted localStorage key stable', () => {
    expect(SFX_MUTE_KEY).toBe('Taming the Elements.muted');
  });

  it('is the one key shared by sfx and arena audio', () => {
    expect(REEXPORT).toBe(SFX_MUTE_KEY);
    expect(MUTE_STORAGE_KEY).toBe(SFX_MUTE_KEY);
  });
});
