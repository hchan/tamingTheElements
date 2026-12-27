import { describe, expect, it } from 'vitest';
import { BUILDER_LOAD_CAP, currentLoad1, loadRefusal } from '../../tools/ci/check-builder-load';

describe('check:builder load pause', () => {
  it('refuses at load1 28 and above', () => {
    expect(BUILDER_LOAD_CAP).toBe(28);
    expect(loadRefusal(28)).toMatch(/^check:builder: Mac load1 28\.0 is at or above 28/);
    expect(loadRefusal(40)).toBeDefined();
  });
  it('proceeds at load1 27.9', () => {
    expect(loadRefusal(27.9)).toBeUndefined();
  });
  it('TTE_POOL_LOAD1 overrides the host load', () => {
    expect(currentLoad1({ TTE_POOL_LOAD1: '30' }, () => 1)).toBe(30);
    expect(currentLoad1({}, () => 5)).toBe(5);
  });
});
