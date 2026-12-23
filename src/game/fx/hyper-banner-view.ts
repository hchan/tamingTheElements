import type Phaser from 'phaser';
import { resolutionOf } from '../boot/viewport';
import { viewOfCamera } from '../hud/arcade-hud';
import { cutUp } from '../hud/banner-lanes';
import { SERIF_FONT } from './fx-font';

/**
 * The hyper-chain counter (HYPER x2, HYPER x3, TEAM HYPER): one pooled low-centre text below the super cut-in title stack and band.
 * It pops in, holds and fades; reduced motion keeps it static and unscaled until it ends. Paused holds its age.
 */
export const HYPER_BANNER_MS = 1400;
const POP_MS = 160;
const FADE_MS = 300;
/** Share of the camera view height the text centre sits at: low, above the action bar (the cut-in title stack fills the upper third under the top HUD). */
const LOW_SHARE = 0.8;
/** Above the cut-in's title (super-view-parts SUPER_TOP_DEPTH = 8) and hero portrait (cutin-view DEPTH = 20), which would wash it out; a literal so the sink does not load those modules. */
const DEPTH = 21;

interface Banner {
  /** Shows `text` (restarting the clock). */
  show(text: string, reduced: boolean): void;
  /** The text while it is live, '' otherwise. */
  text(): string;
}
const banners = new WeakMap<Phaser.Scene, Banner>();

/** Test probe: the live hyper banner text of `scene` ('' when none). */
export const hyperBannerText = (scene: Phaser.Scene): string => banners.get(scene)?.text() ?? '';

/** The banner alpha and scale at `age` ms. Pure. */
export function hyperBannerFrame(age: number, reduced: boolean): { alpha: number; scale: number } {
  if (reduced) return { alpha: 1, scale: 1 };
  const scale = age >= POP_MS ? 1 : 1.5 - (0.5 * age) / POP_MS;
  const left = HYPER_BANNER_MS - age;
  return { alpha: left >= FADE_MS ? 1 : Math.max(0, left / FADE_MS), scale };
}

export function createHyperBanner(scene: Phaser.Scene, paused: () => boolean): Banner {
  const had = banners.get(scene);
  if (had) return had;
  let text: Phaser.GameObjects.Text | undefined;
  let age = HYPER_BANNER_MS;
  let reducedNow = false;
  let attached = false;
  const view = { x: 0, y: 0, w: 0, h: 0 };
  const draw = (): void => {
    if (!text) return;
    const live = age < HYPER_BANNER_MS;
    text.setVisible(live);
    if (!live) return;
    const f = hyperBannerFrame(age, reducedNow);
    const v = viewOfCamera(scene.cameras.main, view);
    text.setPosition(v.x + v.w / 2, v.y + v.h * LOW_SHARE).setAlpha(f.alpha).setScale(f.scale);
  };
  const detach = (): void => {
    if (!attached) return;
    attached = false;
    scene.events.off('update', tick);
    scene.events.off('shutdown', shutdown);
    scene.events.off('destroy', shutdown);
  };
  function shutdown(): void {
    age = HYPER_BANNER_MS;
    text = undefined;
    detach();
    banners.delete(scene);
  }
  function tick(_time: number, delta: number): void {
    // The counter is cast with the cut-in: its clock starts when the cut-in clears, so the whole chain link shows it at full strength.
    if (!paused() && !cutUp((scene as { registry?: Phaser.Data.DataManager }).registry)) age += delta;
    draw();
    if (age >= HYPER_BANNER_MS) detach();
  }
  const banner: Banner = {
    show(label, reduced): void {
      text ??= scene.add
        .text(0, 0, '', { fontFamily: SERIF_FONT, fontSize: '56px', fontStyle: 'bold', color: '#ffd24a', stroke: '#2a0a00', strokeThickness: 8, resolution: resolutionOf(scene) })
        .setOrigin(0.5)
        .setDepth(DEPTH);
      text.setText(label);
      age = 0;
      reducedNow = reduced;
      draw();
      if (!attached) {
        attached = true;
        scene.events.on('update', tick);
        scene.events.once('shutdown', shutdown);
        scene.events.once('destroy', shutdown);
      }
    },
    text: () => (age < HYPER_BANNER_MS && text ? text.text : ''),
  };
  banners.set(scene, banner);
  return banner;
}
