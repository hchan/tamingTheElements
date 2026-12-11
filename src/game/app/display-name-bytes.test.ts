import { describe, expect, it } from 'vitest';
import { checkDisplayName } from './display-name';

describe('checkDisplayName UTF-8 byte cap', () => {
  it('rejects a 16-character name that is 17 UTF-8 bytes (lobby cap is bytes)', () => {
    const name = 'Élodie Brightfox';
    expect(Array.from(name).length).toBe(16);
    expect(new TextEncoder().encode(name).length).toBe(17);
    expect(checkDisplayName(name)).toEqual({ ok: false, reason: 'long' });
  });

  it('accepts a 16-byte ASCII name', () => {
    expect(checkDisplayName('Elodie Brightfox')).toEqual({ ok: true, name: 'Elodie Brightfox' });
  });
});
