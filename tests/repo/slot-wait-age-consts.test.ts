import { describe, expect, it } from 'vitest';
import { STALE_AGE_MS, WAIT_TIMEOUT_MS } from '../../tools/ci/browser-slot';
import { RESERVED_SLOT, SLOT_MAX_AGE_MS } from '../../tools/ci/cpu-slot';

describe('slot wait and age constants', () => {
  it('waiting (45 min) ends well before a slot is stale (4 h)', () => {
    expect(WAIT_TIMEOUT_MS).toBe(45 * 60_000);
    expect(STALE_AGE_MS).toBe(4 * 3600_000);
    expect(WAIT_TIMEOUT_MS).toBeLessThan(STALE_AGE_MS);
  });

  it('cpu slot max age matches the browser slot stale age', () => {
    expect(SLOT_MAX_AGE_MS).toBe(STALE_AGE_MS);
  });

  it('the reserved queue slot name is cpu-slot-q', () => {
    expect(RESERVED_SLOT).toBe('cpu-slot-q');
  });
});
