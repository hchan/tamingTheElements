import type Phaser from 'phaser';

/**
 * Floor Lighting (view only, WP tilemap-floor-lighting): a faint lit sheet over the tiled floor whose normal map is a Phaser 4 simplex
 * noise (`noiseNormalMap`), so each fighter carries a small warm-or-cold light that picks out the grit of the ground around its feet.
 * Dim by design: the sheet is added at a low alpha over dark tiles, so it never lifts the floor toward a fighter's own values (see
 * stage-shade.ts). Skipped without WebGL (Canvas has no lights) or when the factory is missing; a failure disables it for good.
 */
export const FLOOR_LIGHT_DEPTH = -0.77;
/** The normal map and the base sheet are small and stretched over the arena. */
const LIGHT_TEX_W = 320;
const LIGHT_TEX_H = 180;
/** Fighters that carry a light at once (the Lights plugin holds 10 by default). */
export const MAX_FLOOR_LIGHTS = 4;
/** Per stage (1 fire, 2 water, 3 earth, 4 air): sheet alpha (the cap on how bright the floor gets), ambient, light colour, radius, intensity. */
export const STAGE_LIGHT = [
  { alpha: 0.26, ambient: 0x1a0d08, color: 0xff8a4a, radius: 150, intensity: 0.8 },
  { alpha: 0.3, ambient: 0x081018, color: 0x5fa4c8, radius: 200, intensity: 0.8 },
  { alpha: 0.28, ambient: 0x0f0b07, color: 0xc9a36a, radius: 170, intensity: 0.8 },
  { alpha: 0.26, ambient: 0x0c1015, color: 0xbfd2e0, radius: 210, intensity: 0.7 },
] as const;

export interface FloorLight {
  /** Shows the sheet of `stage` (1 to 4; 0 hides it), faded by `alpha`, lit from the `n` fighter boxes (x, y, w, h each). */
  update(stage: number, alpha: number, boxes: ArrayLike<number>, n: number): void;
  /** Probe: whether the sheet exists, is visible, its alpha and how many lights burn. */
  probe(): { made: boolean; visible: boolean; alpha: number; lights: number };
  destroy(): void;
}

interface LightObj { x: number; y: number; intensity: number; setColor?(c: number): unknown; color?: { set(r: number, g: number, b: number): unknown } }
interface LightsMgr {
  enable(): unknown;
  disable(): unknown;
  setAmbientColor(c: number): unknown;
  addLight(x: number, y: number, radius: number, rgb: number, intensity: number): LightObj;
  removeLight(l: LightObj): unknown;
}
interface Sheet {
  setDepth(d: number): unknown;
  setOrigin(x: number, y: number): unknown;
  setDisplaySize(w: number, h: number): unknown;
  setLighting(on: boolean): unknown;
  setBlendMode(m: number): unknown;
  setVisible(v: boolean): unknown;
  setAlpha(a: number): unknown;
  destroy(): void;
}
interface Noise { setOrigin(x: number, y: number): unknown; destroy(): void }

/** What a scene must offer for lit floors: WebGL, a lights plugin and the v4 noise factory. */
function hostOf(scene: Phaser.Scene): { lights: LightsMgr; add: Record<string, unknown> } | undefined {
  const s = scene as unknown as { sys?: { game?: { renderer?: { type?: number } } }; lights?: LightsMgr; add?: Record<string, unknown> };
  if (s.sys?.game?.renderer?.type !== 2) return undefined; // Phaser.WEBGL
  if (!s.lights || typeof s.add?.['noisesimplex2d'] !== 'function' || typeof s.add['image'] !== 'function') return undefined;
  return { lights: s.lights, add: s.add };
}

export function mountFloorLight(scene: Phaser.Scene, w: number, h: number): FloorLight {
  let sheet: Sheet | undefined;
  let kind = 0;
  let broken = false;
  let visible = false;
  let alphaNow = 0;
  let enabled = false;
  const burning: LightObj[] = [];
  const keys: string[] = [];
  // A restored WebGL context gives the drawn textures back empty: forget the stage, so the next update builds the sheet again.
  const renderer = (scene as unknown as { sys?: { game?: { renderer?: { on?(e: string, f: () => void): unknown; off?(e: string, f: () => void): unknown } } } }).sys?.game?.renderer;
  const rebuild = (): void => { kind = 0; };
  renderer?.on?.('restorewebgl', rebuild);

  const dropTextures = (): void => {
    for (const k of keys.splice(0)) (scene.textures as { remove(k: string): unknown }).remove(k);
  };
  const clearLights = (lights: LightsMgr): void => {
    for (const l of burning.splice(0)) lights.removeLight(l);
  };

  /** Builds the sheet for `stage`: a flat dark base whose normal map (drawn once from simplex noise) carries the floor's grit. */
  function build(host: { lights: LightsMgr; add: Record<string, unknown> }, stage: number): void {
    // Cells follow the sheet's height, so the grit keeps its size where the sheet reaches below the arena.
    const tm = scene.textures as unknown as {
      addDynamicTexture(k: string, w: number, h: number): { fill(c: number): unknown; draw(o: unknown, x: number, y: number): unknown; render(): unknown; getWebGLTexture(): unknown; destroy(): void } & { dataSource: unknown[] };
    };
    const normal = tm.addDynamicTexture(`tte-floor-normal-${String(stage)}`, LIGHT_TEX_W, LIGHT_TEX_H);
    const base = tm.addDynamicTexture(`tte-floor-base-${String(stage)}`, LIGHT_TEX_W, LIGHT_TEX_H);
    keys.push(`tte-floor-normal-${String(stage)}`, `tte-floor-base-${String(stage)}`);
    const make = host.add['noisesimplex2d'] as (c: object, x: number, y: number, w: number, h: number) => Noise;
    const noise = make.call(host.add, { noiseCells: [7, (4 * h) / 720], noiseIterations: 3, noiseWarpAmount: 0.5, noiseSeed: stage * 29 + 3, noiseNormalMap: true }, 0, 0, LIGHT_TEX_W, LIGHT_TEX_H);
    noise.setOrigin(0, 0);
    normal.draw(noise, 0, 0);
    normal.render();
    noise.destroy();
    base.fill(0x808080);
    base.render();
    // Documented v4 recipe (FilterList#addNormalTools): inject the drawn texture as the base texture's normal map.
    const baseTex = scene.textures.get(`tte-floor-base-${String(stage)}`) as unknown as { dataSource: unknown[]; source: { constructor: new (t: unknown, gl: unknown) => unknown }[] };
    // The texture's own source names the TextureSource class, so this module needs no Phaser value import.
    const Source = baseTex.source[0]?.constructor;
    if (!Source) throw new Error('no texture source');
    baseTex.dataSource[0] = new Source(baseTex, normal.getWebGLTexture());
    const img = (host.add['image'] as (x: number, y: number, k: string) => Sheet).call(host.add, 0, 0, `tte-floor-base-${String(stage)}`);
    img.setOrigin(0, 0);
    img.setDisplaySize(w, h);
    img.setDepth(FLOOR_LIGHT_DEPTH);
    img.setBlendMode(1); // ADD: the lit sheet only ever brightens, and only a little
    img.setLighting(true);
    sheet = img;
  }

  return {
    update(stage, alpha, boxes, n): void {
      const cfg = stage >= 1 && stage <= 4 ? STAGE_LIGHT[stage - 1] : undefined;
      const host = cfg && !broken ? hostOf(scene) : undefined;
      if (cfg && !broken && !host) broken = true; // no WebGL lights here: never retry
      if (!cfg || !host) {
        sheet?.setVisible(false);
        visible = false;
        return;
      }
      if (!sheet || kind !== stage) {
        sheet?.destroy();
        sheet = undefined;
        dropTextures();
        try {
          build(host, stage);
          kind = stage;
        } catch (err) {
          console.debug('floor light unavailable', err);
          sheet = undefined;
          broken = true;
          visible = false;
          return;
        }
      }
      if (!enabled) {
        host.lights.enable();
        enabled = true;
      }
      host.lights.setAmbientColor(cfg.ambient);
      const lit = Math.min(n, MAX_FLOOR_LIGHTS);
      while (burning.length > lit) host.lights.removeLight(burning.pop() as LightObj);
      for (let i = 0; i < lit; i++) {
        const x = (boxes[i * 4] ?? 0) + (boxes[i * 4 + 2] ?? 0) / 2;
        const y = (boxes[i * 4 + 1] ?? 0) + (boxes[i * 4 + 3] ?? 0); // at the feet
        let l = burning[i];
        if (!l) {
          l = host.lights.addLight(x, y, cfg.radius, cfg.color, cfg.intensity);
          burning.push(l);
        }
        l.x = x;
        l.y = y;
        l.intensity = cfg.intensity;
      }
      alphaNow = cfg.alpha * alpha;
      sheet?.setVisible(true);
      sheet?.setAlpha(alphaNow);
      visible = true;
    },
    probe: () => ({ made: sheet !== undefined, visible, alpha: alphaNow, lights: burning.length }),
    destroy(): void {
      renderer?.off?.('restorewebgl', rebuild);
      const host = hostOf(scene);
      if (host) {
        clearLights(host.lights);
        if (enabled) host.lights.disable();
      }
      sheet?.destroy();
      sheet = undefined;
      dropTextures();
    },
  };
}
