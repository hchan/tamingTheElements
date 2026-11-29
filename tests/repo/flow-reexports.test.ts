import { describe, expect, it } from 'vitest';
import * as helpers from '../../src/game/app/flow-helpers';
import * as flow from '../../src/game/app/flow';

describe('flow.ts re-exports flow-helpers', () => {
  it.each(Object.keys(helpers))('%s is the same function', (name) => {
    expect((flow as Record<string, unknown>)[name]).toBe((helpers as Record<string, unknown>)[name]);
  });
  it('re-exports the four helpers', () => {
    expect(Object.keys(helpers).sort()).toEqual(['enemyAgent', 'slugOf', 'toCoreSetup', 'toOutcome']);
  });
});
