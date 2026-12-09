import { afterEach, describe, expect, it } from 'vitest';
import { brightFloorNow, floorElementNow, setBrightFloor, setFloorElement } from './floor-state';

describe('floor-state', () => {
  afterEach(() => {
    setBrightFloor(false);
    setFloorElement(undefined);
  });
  it('reads back the floor element, including undefined', () => {
    setFloorElement('fire');
    expect(floorElementNow()).toBe('fire');
    setFloorElement(undefined);
    expect(floorElementNow()).toBeUndefined();
  });
  it('reads back the bright flag', () => {
    expect(brightFloorNow()).toBe(false);
    setBrightFloor(true);
    expect(brightFloorNow()).toBe(true);
    setBrightFloor(false);
    expect(brightFloorNow()).toBe(false);
  });
});
