import type Phaser from 'phaser';
import type { Element } from '@core/index';
import { grainOf, type Grain, type Pixels } from './super-area-paint';
import { DEBRIS, picture, type PictureKind } from './super-area-pictures';

/**
 * The painted textures of super damage areas, baked from textures the fight has already loaded (the element's arena floor
 * `bg:<element>` and a debris strip) the first time each is shown, then kept in the game's texture cache for later fights.
 */

/** Size the floor is read at for its grain. */
const GRAIN_W = 512;
const GRAIN_H = 288;
const READ_KEY = 'superarea:read';
const KINDS: readonly PictureKind[] = ['beam', 'wisp', 'tide', 'vortex', 'quake'];

export interface SuperAreaArt {
  /** The key of the painted texture; undefined when the floor it is painted from is not loaded. `frame` is the vortex's. */
  texture(kind: PictureKind, element: Element, dir: number, frame: number): string | undefined;
}

/** The pixels of a loaded texture, at its own size unless one is given. */
function read(scene: Phaser.Scene, key: string, width?: number, height?: number): Pixels | undefined {
  if (!scene.textures.exists(key)) return undefined;
  const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const w = width ?? source.width;
  const h = height ?? source.height;
  const temp = scene.textures.createCanvas(READ_KEY, w, h);
  if (!temp) return undefined;
  const ctx = temp.getContext();
  ctx.drawImage(source, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  scene.textures.remove(READ_KEY);
  return { data, w, h };
}

function bake(scene: Phaser.Scene, key: string, p: Pixels): boolean {
  const tex = scene.textures.createCanvas(key, p.w, p.h);
  if (!tex) return false;
  const ctx = tex.getContext();
  const image = ctx.createImageData(p.w, p.h);
  image.data.set(p.data);
  ctx.putImageData(image, 0, 0);
  tex.refresh();
  return true;
}

export function createSuperAreaArt(scene: Phaser.Scene): SuperAreaArt {
  const grains = new Map<Element, Grain>();
  // Keyed by a number, so asking again each frame builds no string.
  const keys = new Map<Element, Map<number, string>>();
  const paint = (kind: PictureKind, element: Element, dir: number, frame: number, key: string): boolean => {
    if (scene.textures.exists(key)) return true;
    let grain = grains.get(element);
    if (!grain) {
      const floor = read(scene, `bg:${element}`, GRAIN_W, GRAIN_H);
      if (!floor) return false;
      grain = grainOf(floor);
      grains.set(element, grain);
    }
    const strip = DEBRIS[element];
    return bake(scene, key, picture(kind, element, dir, frame, grain, strip ? read(scene, strip) : undefined));
  };
  return {
    texture(kind, element, dir, frame) {
      const turned = kind === 'vortex' || kind === 'quake' ? 0 : dir;
      const step = kind === 'vortex' ? frame : 0;
      const id = (KINDS.indexOf(kind) * 8 + turned) * 16 + step;
      let made = keys.get(element);
      if (!made) keys.set(element, (made = new Map<number, string>()));
      let key = made.get(id);
      if (key !== undefined) return key;
      key = `superarea:${kind}:${element}:${String(turned)}:${String(step)}`;
      if (!paint(kind, element, turned, step, key)) return undefined;
      made.set(id, key);
      return key;
    },
  };
}
