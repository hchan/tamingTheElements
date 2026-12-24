import { describe, expect, it, vi } from 'vitest';
import { SimEventKind } from '@core/index';
import { ev, mount } from '../fx/terrain-view-testkit';

// The match's local side is 1 (an online guest): the Arena publishes it, and the terrain view reads it at mount.
vi.mock('../platform/local-side', async (load) => ({
  ...(await load<typeof import('../platform/local-side')>()),
  localSideOf: () => 1,
}));

describe('terrain patch line for the online guest', () => {
  it('speaks when the side-1 hero steps on a patch, and not when the foe does', () => {
    const v = mount();
    v.feed(101, [ev(SimEventKind.patchEntered, 101, { team: 0, stage: 2 })]);
    expect(v.lines).toEqual([]);
    v.feed(102, [ev(SimEventKind.patchEntered, 102, { team: 1, stage: 1 })]);
    expect(v.lines.map((l) => l.key)).toEqual(['patchIn1']);
  });
});
