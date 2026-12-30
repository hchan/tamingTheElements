import { afterEach, describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import type { RenderCharacter } from '@core/index';
import { setSavedPrefs } from '../platform/a11y/prefs';
import { showFrame, type FrameCtx } from './pose-frames';
import { SheetBook } from './pose-sheets';

// High contrast drops the hero grade. Its system setting can change mid-fight, and the body on screen must change with it.
const textures = { exists: () => true, get: () => ({ frameTotal: 1, has: () => true, getFrameNames: () => [] }) };
const scene = { textures, load: {} } as unknown as Phaser.Scene;

function image(): Phaser.GameObjects.Image {
  const img = {
    texture: { key: '' },
    setTexture(key: string) { img.texture.key = key; return img; },
    setFrame: () => img,
    setFlipX: () => img,
  };
  return img as unknown as Phaser.GameObjects.Image;
}

afterEach(() => { setSavedPrefs({}); });

describe('the hero grade when high contrast changes during a fight', () => {
  const contrast = (on: boolean): void => { setSavedPrefs({ highContrast: on }); };

  it('follows on the walk-cycle art, both ways', () => {
    const img = image();
    img.setTexture('map:kindrel~grim'); // as character-view left it
    const x = { scene, book: {}, s: { phase: [0], hflip: [0], lean: [0] } } as unknown as FrameCtx;
    const gait = { reverse: false, stridePx: 40 } as never;
    const show = (): string => {
      showFrame(x, img, { sprite: 'kindrel' } as unknown as RenderCharacter, 0, 0, undefined, 0, false, 0, gait);
      return img.texture.key;
    };
    contrast(false);
    expect(show()).toBe('map:kindrel~grim');
    contrast(true);
    expect(show()).toBe('map:kindrel');
    contrast(false);
    expect(show()).toBe('map:kindrel~grim');
  });

  it('follows on a sprite sheet', () => {
    const res = { sheetUrl: () => 'x.png', frames: () => [] } as unknown as ConstructorParameters<typeof SheetBook>[1];
    const book = new SheetBook(scene, res, '/');
    contrast(false);
    book.want('kindrel');
    expect(book.texture('kindrel', 'sheet:kindrel')).toBe('sheet:kindrel~grim');
    contrast(true);
    expect(book.texture('kindrel', 'sheet:kindrel')).toBe('sheet:kindrel');
    contrast(false);
    expect(book.texture('kindrel', 'sheet:kindrel')).toBe('sheet:kindrel~grim');
  });
});
