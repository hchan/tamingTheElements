import { describe, expect, it } from 'vitest';
import { limitsOf } from '../../tools/ci/e2e-route';
import { DEFAULT_LIMITS } from '../../tools/ci/pc-decide';

describe('limitsOf env numbers', () => {
  for (const bad of ['0x10', '1e2', '-5', ' 4', '4 ', '']) {
    it(`falls back to the default for ${JSON.stringify(bad)}`, () => {
      expect(limitsOf({ TTE_MAC_LOAD_MAX: bad, TTE_MAC_LOAD_WAIT_SEC: bad, TTE_PC_BUSY_WAIT_SEC: bad })).toEqual(DEFAULT_LIMITS);
    });
  }
  it('keeps valid integers and decimals', () => {
    const l = limitsOf({ TTE_MAC_LOAD_MAX: '6.5', TTE_MAC_LOAD_WAIT_SEC: '10', TTE_PC_BUSY_WAIT_SEC: '0' });
    expect(l.macLoadMax).toBe(6.5);
    expect(l.macLoadWaitSec).toBe(10);
    expect(l.pcBusyWaitSec).toBe(0);
  });
});
