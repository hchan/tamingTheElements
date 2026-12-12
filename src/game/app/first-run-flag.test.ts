import { describe, expect, it } from 'vitest';
import { FIRST_RUN_KEY } from './first-run-hint';
import { FIRST_RUN_FLAG } from '../platform/input/keys-moved-note';

describe('first-run flag', () => {
  it('keeps the keys-moved note flag name in step with the first-run hint key', () => {
    expect(FIRST_RUN_FLAG).toBe(FIRST_RUN_KEY);
  });
});
