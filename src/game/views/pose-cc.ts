import type Phaser from 'phaser';
import type { RenderCharacter } from '@core/index';
import { TICK_MS, type CcState } from '../fx/cc-fx';
import { sharedCcTracker } from '../fx/cc-share';
import { frostRimOn, setFrostRim } from '../fx/frost-rim';
import { FROZEN_TINT, TINT_MULTIPLY } from './character-view-parts';
import { applyCcPose, applyCcRelease, ccFamilyOf, ccStyleOf } from './cc-pose';
import { SLOTS } from './pose-layer-types';
import type { Pose } from './pose-math';

/**
 * Crowd-control body looks on the pose layer: the hold and release poses of cc-pose.ts (downed lies sunk and tipped), and
 * the frost tint of an iced hero. The states come from the overlay's tracker (fx/cc-share.ts); with no tracker yet this is a no-op.
 */
export class PoseCc {
  /** 1 while this layer put the frost tint on the slot's image (CharacterView only clears the tint it set itself). */
  private readonly frost = new Uint8Array(SLOTS);

  constructor(private readonly scene: Phaser.Scene) {}

  apply(p: Pose, img: Phaser.GameObjects.Image, c: RenderCharacter, slot: number, move: number, reduced: boolean): void {
    const st = sharedCcTracker(this.scene)?.state(slot);
    this.pose(p, st, c, move, reduced);
    setFrostRim(this.scene, img, frostRimOn(st?.kind));
    if (st?.kind === 'iced') {
      this.frost[slot] = 1;
      img.setTint(FROZEN_TINT).setTintMode(TINT_MULTIPLY);
    } else if (this.frost[slot] === 1) {
      this.frost[slot] = 0;
      if (st?.kind !== 'locked') img.clearTint();
    }
  }

  private pose(p: Pose, st: CcState | undefined, c: RenderCharacter, move: number, reduced: boolean): void {
    if (!st) return;
    const family = ccFamilyOf(c.sprite, c.element);
    const style = ccStyleOf(c.sprite);
    if (st.kind !== 'none') applyCcPose(p, st.kind, family, style, st.hold, st.age * TICK_MS, st.side, move, reduced);
    if (st.release !== 'none') applyCcRelease(p, st.release, family, style, st.releaseAge * TICK_MS, st.releaseSide, reduced);
  }
}
