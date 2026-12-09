import { describe, expect, it } from 'vitest';
import {
  FIGHT_OVER_EVENT,
  FIGHT_SETTLED_EVENT,
  ROUND_OVER_EVENT,
  SUPER_CUT_EVENT,
  TAG_CALL_EVENT,
} from './battle-window-events';

describe('battle window event names', () => {
  it('keeps each name', () => {
    expect(ROUND_OVER_EVENT).toBe('tte:round-over');
    expect(SUPER_CUT_EVENT).toBe('tte:super-cut');
    expect(TAG_CALL_EVENT).toBe('tte:tag-call');
    expect(FIGHT_OVER_EVENT).toBe('tte:fight-over');
    expect(FIGHT_SETTLED_EVENT).toBe('tte:fight-settled');
  });
});
