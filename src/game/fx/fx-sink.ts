import type { Element } from '@core/index';

/** Where effects land; the Phaser implementation is `createPhaserFxSink`. */
export interface FxSink {
  /** Additive wash for 2 render frames, then `tint` (CharacterView owns the tint); `holdFrames` holds the wash (heavy hits, view-only). */
  flash(target: number, tint: number, holdFrames?: number): void;
  /** `count` particles flying out; `offsets[2i], offsets[2i + 1]` are unit-ish directions (reused buffer). */
  burst(target: number, offsets: Float32Array, count: number, color: number, element?: Element): void;
  /** One static spark for 100 ms: the reduced-motion stand-in for `burst`. */
  spark(target: number, color: number, element?: Element, attacker?: number): void;
  shake(durationMs: number, intensity: number): void;
  /** Renderer-only camera punch-in on a KO (optional; EventFx never calls it under reduced motion). */
  koPunch?(target?: number): void;
  /** Renderer-only KO desaturation wash (optional; EventFx never calls it under reduced motion). */
  koWash?(): void;
  /** Shockwave ring at `target` in `color` for a heavy hit (weight 2), super (3) or KO (4); optional, never called under reduced motion. */
  ring?(target: number, color: number, weight: number): void;
  /** Super hit on `target`: oversized gold number sized by `fraction` of its life, a gold spark burst and (when `flash`) one screen pulse; optional, never called under reduced motion except `reduced` true for the still number. */
  superHit?(target: number, amount: number, fraction: number, flash: boolean, reduced: boolean): void;
  /** Directional spark fan from `target` away from `attacker` in `color`, by strength 0..3 (optional; never called under reduced motion). */
  streaks?(attacker: number, target: number, color: number, strength: number, element?: Element): void;
  /** Pieces of the victim's own `element` shed from `target`, thrown away from `attacker`, by strength 0..3 (optional; never called under reduced motion). */
  debris?(attacker: number, target: number, element: Element, strength: number): void;
  /** Squash-and-recoil of `target` away from `attacker` over the hit-stop and just after, by strength 0..3 (optional; never called under reduced motion). */
  recoil?(attacker: number, target: number, strength: number): void;
  /** Attacker steps towards `target` as the blow lands, by strength 0..3 (optional; never called under reduced motion). */
  lunge?(attacker: number, target: number, strength: number): void;
  /** Hit-stop jitter on `target` while the view tick is below `untilTick` (the freeze deadline, W.tick units). */
  jitter(target: number, untilTick: number): void;
  /** Painted element impact strip played once over `target` (optional; skipped under reduced motion by EventFx). */
  impact?(target: number, element: Element): void;
  /** Pale-blue crystal shards plus a lingering frost ring under `target` for a water hit (optional; never called under reduced motion). */
  frost?(target: number): void;
  /** Element signature burst on `target` for a fire, earth, air or void hit (flame tongues, rock chunks, air slashes, void implosion); optional, never called under reduced motion. */
  signature?(target: number, element: Element): void;
  /** Larger damage pop over `target` at font size `size` (optional; never called under reduced motion or for supers). */
  pop?(target: number, amount: number, size: number): void;
  /** Floating damage number over `target`. */
  number(target: number, amount: number, scaled: boolean, counter: boolean): void;
  /**
   * The super cinematic for `caster` (Arcade): from view tick `fromTick` until `untilTick`, the freeze deadline in W.tick
   * units; `reduced` drops its motion (no slide, no punch-in) and keeps the dim, band and name.
   */
  superCut(caster: number, fromTick: number, untilTick: number, reduced: boolean, superId?: number): void;
  /** Short centre banner text (hyper chain: HYPER x2, HYPER x3, TEAM HYPER); optional, text only so reduced motion keeps it. */
  banner?(text: string): void;
  /** An online rollback took the super back: the cut-in and its burst go at once. */
  cancelSuper?(): void;
  /** An online rollback took the K.O. back: the wash and the camera punch-in go at once. */
  cancelKo?(): void;
  /** Takes the `banner` text down at once. */
  cancelBanner?(): void;
}
