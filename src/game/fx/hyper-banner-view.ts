import type Phaser from 'phaser';
import { LOGICAL_HEIGHT, resolutionOf } from '../boot/viewport';
import { viewOfCamera } from '../hud/arcade-hud';
import { BANNER_KEY, cutUp, LaneWait } from '../hud/banner-lanes';
import { callBesideStun, stunLineOf } from '../hud/stun-call-spot';
import { SERIF_FONT } from './fx-font';

/**
 * The hyper-chain counter (HYPER x2, HYPER x3, TEAM HYPER): one pooled low-centre text below the super cut-in title stack and band.
 * It waits for the round banner lane (hidden and clock held while a round banner is up), pops in, holds and fades; reduced motion keeps it static and unscaled until it ends. Paused holds its age.
 * The ASSIST call is this text too. While the stun line holds its row, it sits to the right of that line (stun-call-spot `callBesideStun`),
 * and it stays there after the line goes, so it never jumps back mid-call.
 */
export const HYPER_BANNER_MS = 1400;
const POP_MS = 160;
const FADE_MS = 300;
/** Share of the camera view height the text centre sits at: low, above the action bar (the cut-in title stack fills the upper third under the top HUD). */
const LOW_SHARE = 0.8;
/** View ticks are 50 Hz: 20 ms each (the lane wait counts in them). */
const TICK_MS = 20;
/** Above the cut-in's title (super-view-parts SUPER_TOP_DEPTH = 8) and hero portrait (cutin-view DEPTH = 20), which would wash it out; a literal so the sink does not load those modules. */
const DEPTH = 21;

interface Banner {
  /** Shows `text` (restarting the clock). */
  show(text: string, reduced: boolean): void;
  /** Takes it down at once. */
  hide(): void;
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
  /** Waits for the round banner lane (a held K.O. banner cannot swallow the counter: LaneWait caps it). */
  const lane = new LaneWait();
  let held = false;
  const view = { x: 0, y: 0, w: 0, h: 0 };
  /** Where this call was moved aside to, in shares of the view width (the camera may pan after the line goes): left edge and room. */
  let aside: { at: number; room: number } | undefined;
  const draw = (): void => {
    if (!text) return;
    const live = age < HYPER_BANNER_MS && !held;
    text.setVisible(live);
    if (!live) return;
    const f = hyperBannerFrame(age, reducedNow);
    const v = viewOfCamera(scene.cameras.main, view);
    const x = v.x + v.w / 2;
    const y = v.y + v.h * LOW_SHARE;
    const side = callBesideStun(x, y, text.width, text.height, stunLineOf(scene), v.x + v.w, v.h / LOGICAL_HEIGHT);
    if (side) aside = { at: (side.left - v.x) / v.w, room: (side.most * text.width) / v.w };
    const scale = aside ? Math.min(f.scale, (aside.room * v.w) / text.width) : f.scale;
    text.setPosition(aside ? v.x + aside.at * v.w + (text.width * scale) / 2 : x, y).setAlpha(f.alpha).setScale(scale);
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
    held = false;
    text = undefined;
    detach();
    banners.delete(scene);
  }
  function tick(_time: number, delta: number): void {
    // The counter is cast with the cut-in: its clock starts when the cut-in clears, so the whole chain link shows it at full strength.
    // Decision (delayed-hyper-banner-minors-1223): the clock starts after the cut-in, so the counter reads at full strength over it and keeps its ~1.4 s tail.
    // A round banner owns the centre: the counter neither draws nor ages until it clears (or the lane wait cap runs out).
    const reg = (scene as { registry?: Phaser.Data.DataManager }).registry;
    if (!paused()) {
      held = lane.hold(reg?.get(BANNER_KEY) === true, delta / TICK_MS);
      if (!held) lane.reset();
      if (!held && !cutUp(reg)) age += delta;
    }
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
      lane.reset();
      held = false;
      aside = undefined;
      reducedNow = reduced;
      draw();
      if (!attached) {
        attached = true;
        scene.events.on('update', tick);
        scene.events.once('shutdown', shutdown);
        scene.events.once('destroy', shutdown);
      }
    },
    hide(): void {
      age = HYPER_BANNER_MS;
      draw();
      detach();
    },
    text: () => (age < HYPER_BANNER_MS && !held && text ? text.text : ''),
  };
  banners.set(scene, banner);
  return banner;
}
