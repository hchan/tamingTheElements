import { describe, expect, it } from 'vitest';
import { mountTileFloor } from './terrain-floor';
import { fakeScene, PAINT, TILES } from './terrain-view-testkit';

const mount = (textures: string[] = [TILES, PAINT]) => {
  const arena = fakeScene(textures);
  return { arena, floor: mountTileFloor(arena.scene, '/', 7, 5) };
};

describe('mountTileFloor', () => {
  it('builds a tile layer, painted floor, edge strip and veil for a terrain stage', () => {
    const { arena, floor } = mount();
    floor.update(2, 1);
    expect(floor.stage).toBe(2);
    expect(arena.layers).toHaveLength(1);
    expect(arena.made.filter((o) => o.kind === 'layer')).toHaveLength(1);
    expect(arena.made.filter((o) => o.kind === 'image' && o.texture.key === PAINT)).toHaveLength(2); // the floor and its mirrored copy below the arena
    expect(arena.made.filter((o) => o.kind === 'rectangle')).toHaveLength(2);
    expect(arena.made.every((o) => o.visible)).toBe(true);
  });

  it('builds nothing for a stage without terrain (0)', () => {
    const { arena, floor } = mount();
    floor.update(0, 1);
    expect(floor.stage).toBe(0);
    expect(arena.layers).toHaveLength(0);
    expect(arena.made).toHaveLength(0);
  });

  it('requests the atlases it lacks and builds nothing until they load', () => {
    const { arena, floor } = mount([]);
    expect(arena.loads).toEqual([TILES, PAINT]);
    floor.update(1, 1);
    expect(floor.stage).toBe(0);
    expect(arena.made).toHaveLength(0);
  });

  it('hides the floor when the stage goes back to none', () => {
    const { arena, floor } = mount();
    floor.update(1, 1);
    floor.update(0, 1);
    expect(arena.made.length).toBeGreaterThan(0);
    expect(arena.made.every((o) => !o.visible)).toBe(true);
  });

  it('destroy tears down every object it created', () => {
    const { arena, floor } = mount();
    floor.update(3, 1);
    expect(arena.made.length).toBeGreaterThan(0);
    expect(arena.made.every((o) => !o.destroyed)).toBe(true);
    floor.destroy();
    expect(arena.made.every((o) => o.destroyed)).toBe(true);
  });
});
