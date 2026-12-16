import { describe, expect, it } from 'vitest';
import { drawnFacing, nearestFoeX } from './foe-facing';
import { frameOpaque, opaqueColumns, OPAQUE_ALPHA_MIN } from './opaque-span';
import { tagEntryDir, tagEntryOf } from './tag-entry';

// Cases added after mutating boundaries in the views helpers and seeing the sibling tests stay green.
describe('opaque-span boundaries', () => {
  it('counts a texel whose alpha equals the minimum as opaque', () => {
    expect(opaqueColumns([0, 0, 0, OPAQUE_ALPHA_MIN], 1, 1)).toEqual([0, 1]);
    expect(opaqueColumns([0, 0, 0, OPAQUE_ALPHA_MIN - 1], 1, 1)).toBeUndefined();
  });
  it('treats an empty recorded span as unmeasured', () => {
    expect(frameOpaque({ width: 10, customData: { tteOpaqueX: [5, 5] } })).toBeUndefined();
    expect(frameOpaque({ width: 10, customData: { tteOpaqueX: [5, 6] } })).toEqual([5, 6]);
  });
});

describe('foe-facing', () => {
  it('keeps the first of two equally near foes', () => {
    expect(nearestFoeX(100, 0, [1, 1], [1, 1], [90, 110])).toBe(90);
  });
  it('keeps a locked south-east face on the east half when the foe is east', () => {
    expect(drawnFacing(7, true, 0, 50, 0)).toBe(7);
  });
});

describe('tag-entry boundaries', () => {
  const teams = [0, 0, 1];
  const have = [1, 0, 1];
  it('keeps a slide that ends exactly on the left wall limit', () => {
    expect(tagEntryOf({ to: 1, from: 0, team: 0 }, 3, teams, have, [160, 0, 460])).toEqual([1, 1]);
    expect(tagEntryOf({ to: 1, from: 0, team: 0 }, 3, teams, have, [159, 0, 459])[0]).toBe(0);
  });
  it('keeps a slide that ends exactly on the right wall limit', () => {
    expect(tagEntryOf({ to: 1, from: 0, team: 0 }, 3, teams, have, [1680, 0, 1380])).toEqual([-1, 1]);
    expect(tagEntryOf({ to: 1, from: 0, team: 0 }, 3, teams, have, [1681, 0, 1381])[0]).toBe(0);
  });
  it('slides toward the right when the foe stands on the same x', () => {
    expect(tagEntryDir(1, 0, 0, teams, have, [500, 0, 500])).toBe(1);
  });
  it('falls back to the team side when the incoming and outgoing slot are the same', () => {
    expect(tagEntryDir(1, 1, 0, [1, 0], [1, 1], [100, 500])).toBe(1);
  });
  it('ignores a slot with a negative team', () => {
    expect(tagEntryDir(3, 0, 0, [0, -1, 1, 0], [1, 1, 1, 0], [500, 600, 100, 0])).toBe(-1);
  });
});
