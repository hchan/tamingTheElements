import type Phaser from 'phaser';
import { loadPicture } from '../assets/load-picture';

/**
 * Optional painted plates for the feet rings (idea status-effect-ring-art): freeze (5), slow (6), speed (7), tide (9) and daze (10). A plate is loaded
 * lazily the first time its status is on screen; until it is ready, or if it fails to load, the procedural ring (status-ring.ts)
 * is drawn. Presentation only. Art: public/assets/img/fx/status/, tools/assets/status-ring/.
 */
export const RING_ART: Readonly<Record<number, { readonly key: string; readonly url: string }>> = {
  5: { key: 'status-ring-freeze', url: 'assets/img/fx/status/freeze.png' },
  6: { key: 'status-ring-slow', url: 'assets/img/fx/status/slow.png' },
  7: { key: 'status-ring-speed', url: 'assets/img/fx/status/speed.png' },
  9: { key: 'status-ring-tide', url: 'assets/img/fx/status/tide.png' },
  10: { key: 'status-ring-daze', url: 'assets/img/fx/status/daze.png' },
};

/** Arena stage kind of a water floor (RenderView.arcade().stage: 1 fire, 2 water, 3 earth, 4 air). */
export const WATER_STAGE = 2;
const FIRE_STAGE = 1;
const EARTH_STAGE = 3;
const SLOW_STATUS = 6;

export interface PlateStyle {
  readonly tint: number | undefined;
  /** Alpha cap for the plate. */
  readonly alpha: number;
  /** Dark copy drawn behind the plate (black, `outlineAlpha`, scaled by `outlineScale`), or undefined. */
  readonly outlineAlpha: number | undefined;
  readonly outlineScale: number;
}

/** Slow's blue-grey plate vanishes on the blue water floor: there it is drawn a pale cool brass, lighter than the earth floor brown (contrasts with blue water) with a darker, wider outline copy behind it. */
export function plateStyle(status: number, stage: number): PlateStyle {
  if (status === SLOW_STATUS && stage === WATER_STAGE) return { tint: 0xb4b08c, alpha: 0.5, outlineAlpha: 0.6, outlineScale: 1.04 };
  // Fire (1) and earth (3) floors are warm and dark: the plain blue-grey plate sank into them, so it is drawn pale frosted teal with a dark outline copy.
  if (status === SLOW_STATUS && (stage === FIRE_STAGE || stage === EARTH_STAGE)) return { tint: 0xc4d6da, alpha: 0.6, outlineAlpha: 0.55, outlineScale: 1.04 };
  return { tint: undefined, alpha: 0.85, outlineAlpha: undefined, outlineScale: 1 };
}

export type ArtState = 'idle' | 'loading' | 'ready' | 'error';

/** Which path draws a ring: the plate only when the status has one and it is loaded. */
export function ringPath(status: number, state: ArtState | undefined): 'texture' | 'procedural' {
  return RING_ART[status] !== undefined && state === 'ready' ? 'texture' : 'procedural';
}

export interface RingArt {
  /** Starts a lazy load if the status has a plate and none was tried; returns the path to draw now. */
  path(status: number): 'texture' | 'procedural';
  dispose(): void;
}

export function createRingArt(scene: Phaser.Scene, base: string): RingArt {
  const states = new Map<number, ArtState>();
  const root = base.endsWith('/') ? base : `${base}/`;
  const keyStatus = new Map<string, number>();
  const onError = (file: { key?: string }): void => {
    const st = file.key === undefined ? undefined : keyStatus.get(file.key);
    if (st !== undefined) states.set(st, 'error');
  };
  scene.load.on('loaderror', onError);
  const request = (status: number, art: { key: string; url: string }): void => {
    keyStatus.set(art.key, status);
    if (scene.textures.exists(art.key)) {
      states.set(status, 'ready');
      return;
    }
    states.set(status, 'loading');
    scene.load.once(`filecomplete-image-${art.key}`, () => {
      if (states.get(status) === 'loading') states.set(status, scene.textures.exists(art.key) ? 'ready' : 'error');
    });
    loadPicture(scene.load, art.key, `${root}${art.url}`);
    if (!scene.load.isLoading()) scene.load.start();
  };
  return {
    path(status) {
      const art = RING_ART[status];
      if (!art) return 'procedural';
      if (states.get(status) === undefined) request(status, art);
      return ringPath(status, states.get(status));
    },
    dispose() {
      scene.load.off('loaderror', onError);
      states.clear();
    },
  };
}
