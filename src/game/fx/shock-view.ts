import type Phaser from 'phaser';
import type { ChromaticSplit } from './chromatic-filter-impl';
import { RING_POOL, SUPER_FLASH_MS, koWashStrength } from './hit-feel';
import { createNumberPool } from './shock-numbers';
import { clearWash, drawRings, loadSplit, showFlash, stepFlash, stepSplit, stepWash } from './shock-parts';
import type { ColorMatrixFilter, Ring } from './shock-parts';
import { cutUp } from '../hud/banner-lanes';

/**
 * Renderer-only KO desaturation wash (a camera colour-matrix filter) and hit shockwave rings (one pooled Graphics: a pale
 * halo, a warm core and a bright element line). Both run on one scene update listener that exists only while something
 * plays; paused holds them. Callers skip both under reduced motion.
 */

interface ShockLayer {
  /** Starts the KO wash. */
  wash(): void;
  /** Takes the KO wash off at once (the K.O. did not happen). */
  cancelWash(): void;
  /** Plays a ring at (x, y) in `color`; `weight` 2 heavy, 3 super, 4 KO. */
  ring(x: number, y: number, color: number, weight: number): void;
  /** Super hit: a gold number at (x, y) sized by `fraction` of the victim's life, and (when `flash`) one pale screen pulse. Reduced motion: still number, no pulse. */
  superHit(x: number, y: number, amount: number, fraction: number, flash: boolean, reduced: boolean, owner?: number): void;
  /** Plain-hit damage pop: `amount` punched in large at (x, y) at `size` px, settling and fading in a quarter second (reduced motion: callers skip it). */
  pop(x: number, y: number, amount: number, size: number, owner?: number): void;
  seek(ms: number): void;
  state(): ShockState;
}

export function createShockLayer(scene: Phaser.Scene, paused: () => boolean): ShockLayer {
  const rings: Ring[] = [];
  const numbers = createNumberPool(scene);
  /** Rings and super numbers that landed while the super cut-in ('tte.cut') was up: shown the moment it clears, so the band never hides the first impact. */
  const held: (() => void)[] = [];
  const cutUpNow = (): boolean => cutUp(scene.registry);
  let flashRect: Phaser.GameObjects.Rectangle | undefined;
  let flashAge = -1;
  let washAge = -1;
  let filter: ColorMatrixFilter | undefined;
  let split: ChromaticSplit | undefined;
  let splitAge = -1;
  let gfx: Phaser.GameObjects.Graphics | undefined;
  let attached = false;

  const detach = (): void => {
    if (!attached) return;
    attached = false;
    scene.events.off('update', tick);
    scene.events.off('shutdown', shutdown);
    scene.events.off('destroy', shutdown);
  };
  const drop = (): void => {
    rings.length = 0;
    held.length = 0;
    flashRect = undefined;
    flashAge = washAge = splitAge = -1;
    filter = undefined;
    split = undefined;
    gfx = undefined;
    numbers.drop();
    detach();
  };
  const shutdown = (): void => {
    drop();
    numbers.release();
  };
  function tick(_time: number, delta: number): void {
    if (!paused()) step(delta);
    else if (cutUpNow()) numbers.holdFade(); // a held sim still shows the fade
  }
  function step(delta: number): void {
    if (held.length > 0 && !cutUpNow()) for (const f of held.splice(0)) f();
    if (washAge >= 0 && filter) washAge = stepWash(filter, washAge, delta);
    if (splitAge >= 0 && split) splitAge = stepSplit(split, splitAge, delta);
    if (gfx) drawRings(gfx, rings, delta);
    if (flashAge >= 0) flashAge = stepFlash(flashRect, flashAge, delta);
    const numbersLive = numbers.step(delta);
    if (washAge < 0 && splitAge < 0 && rings.length === 0 && flashAge < 0 && !numbersLive && held.length === 0) detach();
  }
  const attach = (): void => {
    if (attached) return;
    attached = true;
    scene.events.on('update', tick);
    scene.events.once('shutdown', shutdown);
    scene.events.once('destroy', shutdown);
  };
  const layer: ShockLayer = {
    wash(): void {
      filter ??= scene.cameras.main.filters.external.addColorMatrix() as unknown as ColorMatrixFilter;
      filter.active = true;
      washAge = 0;
      const startSplit = (s: ChromaticSplit): void => {
        split ??= s;
        split.active = true;
        splitAge = 0;
        attach();
      };
      if (split) startSplit(split);
      else void loadSplit(scene, () => washAge >= 0 && attached).then((s) => { if (s) startSplit(s); });
      attach();
    },
    cancelWash(): void { washAge = splitAge = -1; clearWash(filter, split); },
    ring(x, y, color, weight): void {
      if (cutUpNow()) {
        held.push(() => { layer.ring(x, y, color, weight); });
        attach();
        return;
      }
      gfx ??= scene.add.graphics().setDepth(11);
      if (rings.length >= RING_POOL) rings.shift();
      rings.push({ x, y, color, weight, age: 0 });
      attach();
    },
    superHit(x, y, amount, fraction, flash, reduced, owner): void {
      if (cutUpNow()) {
        held.push(() => { layer.superHit(x, y, amount, fraction, flash, reduced, owner); });
        attach();
        return;
      }
      if (flash && !reduced) {
        flashRect = showFlash(scene, flashRect);
        flashAge = 0;
        attach(); // the pulse has to fade out even when no number starts (damage numbers off)
      }
      const r = numbers.superHit(x, y, amount, fraction, reduced, owner);
      if (r === 'started') {
        attach();
        step(0);
      }
    },
    pop(x, y, amount, size, owner): void {
      const r = numbers.pop(x, y, amount, size, owner);
      if (r === 'started') attach();
      if (r !== 'none') step(0);
    },
    seek(ms): void {
      if (washAge >= 0) washAge = ms;
      if (splitAge >= 0) splitAge = ms;
      if (flashAge >= 0) flashAge = Math.min(ms, SUPER_FLASH_MS - 1);
      numbers.seek(ms);
      for (const r of rings) r.age = ms;
      step(0);
    },
    state(): ShockState {
      const { nums, pops } = numbers;
      return { washAge, split: split?.amount ?? 0, wash: washAge >= 0 ? koWashStrength(washAge, false) : 0, rings: rings.length, superNumbers: nums.filter((n) => n.live).length, pops: pops.filter((p) => p.live).length, held: held.length, superNumberSize: nums.find((n) => n.live)?.size ?? 0, superNumberTexts: nums.filter((n) => n.live).map((n) => n.text.text) };
    },
  };
  layers.set(scene, layer);
  return layer;
}
/** Test probe: the running wash and rings of `scene`. */
interface ShockState {
  readonly washAge: number;
  /** Chromatic split offset now, 0..KO_SPLIT_PEAK. */
  readonly split: number;
  /** Desaturation now, 0..KO_WASH_PEAK. */
  readonly wash: number;
  readonly rings: number;
  /** Gold super numbers in flight and the font size of the first. */
  readonly superNumbers: number;
  /** Plain-hit damage pops in flight. */
  readonly pops: number;
  /** Rings and numbers waiting for the super cut-in to clear. */
  readonly held: number;
  readonly superNumberSize: number;
  /** The text of each live gold number (one per hit; the r19 ghost was two stacked at one spot). */
  readonly superNumberTexts: readonly string[];
}

const layers = new WeakMap<Phaser.Scene, ShockLayer>();

/** Test probe: the shock layer's state, or undefined before any KO or heavy hit. */
export function shockState(scene: Phaser.Scene): ShockState | undefined {
  return layers.get(scene)?.state();
}

/** Test probe: jumps a running wash and its rings to `ms` in and draws that frame (the sim may stay paused). */
export function shockSeek(scene: Phaser.Scene, ms: number): void {
  layers.get(scene)?.seek(ms);
}
