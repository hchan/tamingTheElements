import type Phaser from 'phaser';
import { resolutionOf, viewHeight, viewWidth } from '../boot/viewport';
import { CHIP_RECTS_KEY, HUD_AVOID_KEY, HUD_AVOID_LUMINANCE, POP_RECTS_KEY, hudFrame, numberBounds, spaceNumber, viewOfCamera, type HudRect } from '../hud/arcade-hud';
import { ORB_CLEAR_GAP, ORB_RECTS_KEY, dropTextsBelowOrbs, orbDrop } from '../hud/orb-clear';
import { cutNumberFadeOf } from '../hud/cut-numbers';
import { readDamageNumbers } from '../platform/damage-numbers-setting';
import { safeLocalStorage } from '../platform/storage/local-save-store';
import { POP_MS, SUPER_NUMBER_RISE_PX, popFrame, superNumberFrame } from './hit-feel';
import { POP_CEIL_FLOOR } from './pop-lanes';
import { collectRects, mergePop, mergeSuper, popY, startPop, startSuper, stepNums, stepPops } from './shock-parts';
import type { Cursor, Num, Pop, Rect } from './shock-parts';

/** The shock layer's gold super numbers and damage pops: pools, HUD rect publishing and the cut-in fade (shock-view.ts owns the rest). */
interface NumberPool {
  readonly nums: readonly Num[];
  readonly pops: readonly Pop[];
  /** Publishes every visible pop and gold number as a WORLD rect (one reused array), so the HUD's grey numbers move clear of them. */
  publish(): void;
  /** Ages both pools by `delta`; returns whether any number is still live. */
  step(delta: number): boolean;
  /** A held sim under the super cut-in still shows the plain-pop fade. */
  holdFade(): void;
  /** 'merged' into a young number, 'started' a new one, or 'none' when there was no slot or damage numbers are off. */
  superHit(x: number, y: number, amount: number, fraction: number, reduced: boolean, owner?: number): 'merged' | 'started' | 'none';
  pop(x: number, y: number, amount: number, size: number, owner?: number): 'merged' | 'started' | 'none';
  seek(ms: number): void;
  /** Forgets every number (the scene is going away). */
  drop(): void;
  /** Removes the published rects from the registry. */
  release(): void;
}

export function createNumberPool(scene: Phaser.Scene): NumberPool {
  /** Settings "Show damage numbers", read once per fight (the pool is made with the fight's effects). */
  const show = readDamageNumbers(safeLocalStorage());
  const nums: Num[] = [];
  const pops: Pop[] = [];
  const numCursor: Cursor = { next: 0 };
  const popCursor: Cursor = { next: 0 };
  let popRects: Rect[] | undefined;
  const camView = { x: 0, y: 0, w: 0, h: 0 };
  /** qa-r119 #3: a plain-hit number over the super cut-in band fades (band rows are HUD units; the camera maps world y to the screen). */
  const popCutFade = (p: Pop): number => {
    const cam = scene.cameras.main;
    const k = cam.zoom / resolutionOf(scene); // the camera also scales by the render resolution
    const sy = (popY(p) - viewOfCamera(cam, camView).y) * k;
    const half = (p.text.displayHeight / 2) * k;
    return cutNumberFadeOf(scene.registry, sy - half, sy + half);
  };
  const frame = { x: 0, y: 0, w: 0, h: 0 };
  /**
   * The HUD draws its top band, the chips, the join-in prompt and the magic orbs over the arena, so a number crossing one of them
   * is drawn under it: a fighter near the top had its damage hidden behind the prompt and the WINS pips.
   */
  const clearHud = (): void => {
    const registry = (scene as { registry?: Phaser.Data.DataManager }).registry;
    const cam = (scene as { cameras?: Phaser.Cameras.Scene2D.CameraManager }).cameras?.main;
    if (!registry || !cam) return;
    const live = [...nums, ...pops].filter((n) => n.live);
    if (live.length === 0) return;
    hudFrame(viewWidth(scene), frame, viewHeight(scene));
    const band = { x: frame.x, y: frame.y - frame.h, w: frame.w, h: frame.h + POP_CEIL_FLOOR };
    const chips = (registry.get(CHIP_RECTS_KEY) as HudRect[][] | undefined) ?? [];
    const orbs = (registry.get(ORB_RECTS_KEY) as HudRect[] | undefined) ?? [];
    const view = viewOfCamera(cam, camView);
    dropTextsBelowOrbs(live, [band, ...chips.flat(), ...orbs], view, frame);
    const avoid = registry.get(HUD_AVOID_KEY) as HudRect[][] | undefined;
    for (const chip of avoid?.[HUD_AVOID_LUMINANCE] ?? []) clearLuminanceChip(chip, view);
  };
  /**
   * The HUD draws the time-of-day chip over the arena too: a number whose path would cross it floats up to its lower edge instead
   * (`start` is where the number's bottom began, `rise` what it has yet to climb). Numbers that start clear above stay up there.
   */
  const clearLuminanceChip = (chip: HudRect, view: HudRect): void => {
    const sx = view.w / frame.w;
    const sy = view.h / frame.h;
    const rect = { x: view.x + (chip.x - frame.x) * sx, y: view.y + (chip.y - frame.y) * sy, w: chip.w * sx, h: chip.h * sy };
    const all = [
      ...pops.filter((p) => p.live).map((p) => ({ t: p.text, age: p.age, start: p.y, rise: popY(p) - popY({ ...p, age: POP_MS }) })),
      ...nums.filter((n) => n.live).map((n) => {
        const now = superNumberFrame(n.age, n.reduced)?.rise ?? 0;
        return { t: n.text, age: n.age, start: n.y + (n.dy ?? 0), rise: n.reduced ? 0 : SUPER_NUMBER_RISE_PX - now };
      }),
    ].sort((a, b) => b.age - a.age); // oldest first: a newer number goes under an older one
    const taken: HudRect[] = [];
    for (const { t, start, rise } of all) {
      const box = { x: t.x - t.displayWidth * t.originX, y: t.y - t.displayHeight * t.originY, w: t.displayWidth, h: t.displayHeight };
      const path = Math.max(box.h, start + box.h * (1 - t.originY) - box.y);
      const to = { x: rect.x, y: rect.y, w: rect.w, h: rect.h + rise };
      const d = orbDrop([to], box.x, box.y, box.w, path, ORB_CLEAR_GAP * sy, taken);
      if (d > 0) t.setPosition(t.x, t.y + d);
      taken.push({ ...box, y: box.y + d });
    }
  };
  /** A new gold number that would sit within a digit of another gold one moves clear of it (and of the white pops). */
  const spaceGold = (n: Num): void => {
    /** A number's box from the spot it started at up to where it has risen to (`top`). */
    const boxOf = (t: Phaser.GameObjects.Text, x: number, top: number, bottom: number): HudRect => ({ x: x - t.width / 2, y: top - t.height / 2, w: t.width, h: bottom - top + t.height });
    const gold = nums.filter((m) => m !== n && m.live).map((m) => {
      const y = m.y + (m.dy ?? 0);
      return boxOf(m.text, m.x + (m.dx ?? 0), y - (superNumberFrame(m.age, m.reduced)?.rise ?? 0), y);
    });
    const cam = (scene as { cameras?: Phaser.Cameras.Scene2D.CameraManager }).cameras?.main;
    if (gold.length === 0 || !cam) return;
    const white = pops.filter((p) => p.live).map((p) => boxOf(p.text, p.x, popY(p), popY(p)));
    const bounds = numberBounds(viewOfCamera(cam, camView), viewWidth(scene), viewHeight(scene));
    const at = spaceNumber(n.x, n.y, n.text.width, n.text.height, gold, [...gold, ...white], bounds);
    n.dx = at.x - n.x;
    n.dy = at.y - n.y;
  };
  const publish = (): void => {
    const registry = (scene as { registry?: Phaser.Data.DataManager }).registry;
    if (!registry) return;
    if (!popRects) registry.set(POP_RECTS_KEY, (popRects = []));
    collectRects(pops, nums, popRects);
  };
  return {
    nums,
    pops,
    publish,
    step(delta): boolean {
      const numsLive = stepNums(nums, delta);
      const popsLive = stepPops(pops, delta, popCutFade);
      clearHud();
      publish();
      return numsLive || popsLive;
    },
    holdFade(): void {
      for (const p of pops) if (p.live) p.text.setAlpha((popFrame(p.age)?.alpha ?? 0) * popCutFade(p));
    },
    superHit(x, y, amount, fraction, reduced, owner) {
      if (!show) return 'none';
      if (mergeSuper(nums, x, y, amount, fraction, owner)) {
        publish();
        return 'merged';
      }
      return startSuper(scene, nums, numCursor, x, y, amount, fraction, reduced, spaceGold, owner) ? 'started' : 'none';
    },
    pop(x, y, amount, size, owner) {
      if (!show) return 'none';
      if (mergePop(pops, x, y, amount, size, owner)) return 'merged';
      return startPop(scene, pops, popCursor, x, y, amount, size, owner) ? 'started' : 'none';
    },
    seek(ms): void {
      for (const n of nums) if (n.live) n.age = ms;
      for (const p of pops) if (p.live) p.age = ms;
    },
    drop(): void {
      nums.length = 0;
      pops.length = 0;
      if (popRects) popRects.length = 0;
    },
    release(): void {
      if (popRects) scene.registry.remove(POP_RECTS_KEY);
      popRects = undefined;
    },
  };
}
