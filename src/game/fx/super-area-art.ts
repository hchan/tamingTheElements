import type Phaser from 'phaser';
import { SuperShape, type Element, type SuperSpec } from '@core/index';
import { VORTEX_FRAMES, grainOf, type Grain, type Pixels } from './super-area-paint';
import { DEBRIS, orient, painting, unturned, type Painting, type PictureKind } from './super-area-pictures';

/**
 * The painted textures of super damage areas, made from textures the fight has already loaded (the element's arena floor
 * `bg:<element>` and a debris strip). Painting one takes several frames' worth of time, so the fight asks for what its heroes
 * can cast (`want`) and `warm` does one slice of that work a frame, from the arena setup on; `texture` finishes on the spot
 * whatever is still missing when it is first shown. The painted pixels are kept for the page's life, so a rematch (a new game
 * with an empty texture cache) only uploads them again.
 */

/** Size the floor is read at for its grain. */
const GRAIN_W = 512;
const GRAIN_H = 288;
const READ_KEY = 'superarea:read';
const KINDS: readonly PictureKind[] = ['beam', 'wisp', 'tide', 'vortex', 'quake'];
const KINDS_OF: Readonly<Record<SuperSpec['shape'], readonly PictureKind[]>> = {
  [SuperShape.beam]: ['beam', 'wisp'],
  [SuperShape.tide]: ['tide'],
  [SuperShape.vortex]: ['vortex'],
  [SuperShape.quake]: ['quake'],
};
/** Side casts first: they are what a fight on a wide floor mostly throws. */
const DIRS: readonly number[] = [0, 4, 2, 6];

interface Base {
  readonly painting: Painting;
  done: boolean;
}

/** The read and painted pixels, which outlive the game. */
const kept = { grains: new Map<Element, Grain>(), debris: new Map<Element, Pixels>(), bases: new Map<string, Base>() };

/** Drops the kept pixels (tests). */
export function forgetSuperAreaPaint(): void {
  kept.grains.clear();
  kept.debris.clear();
  kept.bases.clear();
}

interface Picture {
  readonly kind: PictureKind;
  readonly element: Element;
  /** 0 for the pictures that are never turned. */
  readonly dir: number;
  /** The vortex's frame, else 0. */
  readonly frame: number;
}

export interface SuperAreaArt {
  /** Queues the textures a super of `shape` and `element` can show, whichever way it is cast. */
  want(shape: SuperSpec['shape'], element: Element): void;
  /** One slice of the queued work: at most one texture is uploaded. */
  warm(): void;
  /** The key of the painted texture, made now if need be; undefined when the floor it is painted from is not loaded. */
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

const keyOf = (p: Picture): string => `superarea:${p.kind}:${p.element}:${String(p.dir)}:${String(p.frame)}`;

/** One slice of the way to `p`'s texture: `more` while there is work left, `none` when its floor is not loaded. */
function advance(scene: Phaser.Scene, p: Picture, key: string): 'more' | 'done' | 'none' {
  const { kind, element, dir, frame } = p;
  const baseKey = `${kind}:${element}:${String(frame)}`;
  let base = kept.bases.get(baseKey);
  if (!base) {
    const grain = kept.grains.get(element);
    if (!grain) {
      const floor = read(scene, `bg:${element}`, GRAIN_W, GRAIN_H);
      if (!floor) return 'none';
      kept.grains.set(element, grainOf(floor));
      return 'more';
    }
    const strip = DEBRIS[element];
    if (strip && !kept.debris.has(element)) {
      const pixels = read(scene, strip);
      if (pixels) {
        kept.debris.set(element, pixels);
        return 'more';
      }
    }
    base = { painting: painting(kind, element, frame, grain, kept.debris.get(element)), done: false };
    kept.bases.set(baseKey, base);
  }
  if (!base.done) {
    base.done = base.painting.step();
    return 'more';
  }
  const { pixels } = base.painting;
  return bake(scene, key, unturned(kind) ? pixels : orient(pixels, dir)) ? 'done' : 'none';
}

export function createSuperAreaArt(scene: Phaser.Scene): SuperAreaArt {
  // Keyed by a number, so asking again each frame builds no string.
  const keys = new Map<Element, Map<number, string>>();
  const wanted = new Set<string>();
  const queue: Picture[] = [];
  let next = 0;
  return {
    want(shape, element): void {
      const id = `${String(shape)}:${element}`;
      if (wanted.has(id)) return;
      wanted.add(id);
      for (const dir of DIRS) {
        for (const kind of KINDS_OF[shape]) {
          if (unturned(kind) && dir !== 0) continue;
          for (let frame = 0; frame < (kind === 'vortex' ? VORTEX_FRAMES : 1); frame++) queue.push({ kind, element, dir: unturned(kind) ? 0 : dir, frame });
        }
      }
    },
    warm(): void {
      while (next < queue.length) {
        const p = queue[next] as Picture;
        const key = keyOf(p);
        // Already there (the scene restarted): nothing to do, so on to the next at no cost.
        if (!scene.textures.exists(key)) {
          if (advance(scene, p, key) !== 'more') next++;
          return;
        }
        next++;
      }
    },
    texture(kind, element, dir, frame) {
      const p: Picture = { kind, element, dir: unturned(kind) ? 0 : dir, frame: kind === 'vortex' ? frame : 0 };
      const id = (KINDS.indexOf(kind) * 8 + p.dir) * 16 + p.frame;
      let made = keys.get(element);
      if (!made) keys.set(element, (made = new Map<number, string>()));
      let key = made.get(id);
      if (key !== undefined) return key;
      key = keyOf(p);
      if (!scene.textures.exists(key)) {
        let state = advance(scene, p, key);
        while (state === 'more') state = advance(scene, p, key);
        if (state === 'none') return undefined;
      }
      made.set(id, key);
      return key;
    },
  };
}
