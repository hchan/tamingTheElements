import type Phaser from 'phaser';
import { ceilUnderChip } from '../fx/pop-lanes';
import { coreDisplayWidth, viewHeight } from '../boot/viewport';
import { CALLOUT_RECTS_KEY, CHIP_RECTS_KEY, HUD_AVOID_KEY, NUMBER_RISE_PX, NUMBER_SLOTS, NUMBER_TOP, POP_RECTS_KEY, TAG_CALL_KEY, clampNumber, clearOfPops, numberAlpha, numberHeld, numberLabel, numberRise, projectToHud, type ArcadeHudModel, type HudRect } from './arcade-hud';
import { bottomCentreRect, originRect } from './avoid-rects';
import { styleCombatText } from './combat-text';
import { NUMBER_H_MIN } from './combo-anchor';
import { cutNumberFadeOf } from './cut-numbers';
import { hudText, type HudFlags } from './hud-ctx';
import { HUD_TEXT } from './hud-depths';
import { JOIN_IN_ID, hudOnPage } from './hud-math';
import { ORB_CLEAR_GAP, ORB_RECTS_KEY, orbDrop } from './orb-clear';

/** The DOM "Press to join in" prompt's box in Hud px (the page element covers the canvas), or undefined while none is up. */
export function joinPromptRect(scene: Phaser.Scene): HudRect | undefined {
  const prompt = typeof document === 'undefined' ? null : document.getElementById(JOIN_IN_ID);
  if (!prompt || prompt.style.visibility === 'hidden') return undefined;
  const { hudLeft, hudTop, k } = hudOnPage(scene.game.canvas.getBoundingClientRect(), coreDisplayWidth(scene), viewHeight(scene));
  const r = prompt.getBoundingClientRect();
  return { x: (r.left - hudLeft) / k, y: (r.top - hudTop) / k, w: r.width / k, h: r.height / k };
}

/** The CHIP_RECTS_KEY slot of the prompt: 0 and 1 are the teams' status chips, 2 the charge chip and sky badge. */
const PROMPT_SLOT = 3;

/** Publishes the join-in prompt with the chip rects, so the word call-outs over a fighter (CHARGE!, ROOTED, SNAG) stay under it. */
function publishPrompt(registry: Phaser.Data.DataManager, prompt: HudRect | undefined): void {
  let all = registry.get(CHIP_RECTS_KEY) as (HudRect[] | undefined)[] | undefined;
  if (!prompt) {
    if (all && all.length > PROMPT_SLOT) all[PROMPT_SLOT] = [];
    return;
  }
  if (!all) registry.set(CHIP_RECTS_KEY, (all = [[], []]));
  all[2] ??= []; // no holes: the readers walk every slot
  (all[PROMPT_SLOT] ??= [])[0] = prompt;
}

/** Arcade damage numbers: pooled texts that float up, kept on screen and clear of the live pops, call-outs, combo counters, magic orbs, the top chips, the join-in prompt and each other (DMGNUM-1). */
export class HudNumbers {
  /** Pooled texts, created on first use: one per damage-number slot. */
  private texts: (Phaser.GameObjects.Text | undefined)[] = [];
  private serials: number[] = [];
  /** Per number slot: how far the pop/call-out solver moved it from its spot (kept while it lives, so it never jumps back). */
  private readonly shift = new Float32Array(NUMBER_SLOTS * 2);
  /** This frame's obstacles for a damage number (live pops and call-outs in Hud px, then the numbers already placed) and how many are set. */
  readonly obstacles: { x: number; y: number; w: number; h: number; number?: boolean }[] = [];
  private obstacleCount = 0;
  /** How many leading `obstacles` are live pops and call-outs. */
  popCount = 0;
  private readonly corner = { x: 0, y: 0 };
  private readonly cleared = { x: 0, y: 0 };
  private readonly avoid: HudRect[] = [];
  private readonly projected = { x: 0, y: 0 };
  /** The tallest damage number seen this match (at least the 38 px hit size): the number lane's height. */
  numberH = NUMBER_H_MIN;

  constructor(private readonly scene: Phaser.Scene, private readonly flags: HudFlags) {}

  /** Test probe: the visible damage numbers' boxes in Hud px (origin is bottom centre). */
  boxes(): { x: number; y: number; w: number; h: number }[] {
    const out: { x: number; y: number; w: number; h: number }[] = [];
    if (!this.flags.showNumbers) return out;
    for (const t of this.texts) if (t?.visible && t.alpha > 0) out.push({ x: t.x - t.displayWidth / 2, y: t.y - t.displayHeight, w: t.displayWidth, h: t.displayHeight });
    return out;
  }

  /** Test probe: the live white pops' and call-outs' boxes the numbers keep clear of, in Hud px. */
  popBoxes(): { x: number; y: number; w: number; h: number }[] {
    return this.obstacles.slice(0, this.popCount).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
  }

  /** Fills `obstacles` with the live white pops' and call-outs' rects (world px under POP_RECTS_KEY / CALLOUT_RECTS_KEY) projected to Hud px. */
  collectObstacles(from: HudRect | undefined, frame: HudRect): void {
    let k = 0;
    if (from) {
      const sx = frame.w / from.w;
      const sy = frame.h / from.h;
      for (const key of [POP_RECTS_KEY, CALLOUT_RECTS_KEY]) {
        const rects = this.scene.registry.get(key) as HudRect[] | undefined;
        if (!rects) continue;
        for (const w of rects) {
          const c = projectToHud(w.x, w.y, from, frame, this.corner);
          const r = (this.obstacles[k] ??= { x: 0, y: 0, w: 0, h: 0 });
          r.x = c.x;
          r.y = c.y;
          r.w = w.w * sx;
          r.h = w.h * sy;
          r.number = key === POP_RECTS_KEY;
          k++;
        }
      }
    }
    this.popCount = k;
    this.obstacleCount = k;
  }

  /** Place this frame's numbers, after the combo counters (`comboTexts`), which they keep clear of. */
  draw(model: ArcadeHudModel, from: HudRect | undefined, frame: HudRect, dim: number, comboTexts: readonly (Phaser.GameObjects.Text | undefined)[]): void {
    const prompt = joinPromptRect(this.scene);
    publishPrompt(this.scene.registry, prompt);
    if (!this.flags.showNumbers) {
      for (const t of this.texts) t?.setVisible(false);
      return;
    }
    const reduced = this.flags.reduceMotion;
    const avoid = this.avoid;
    avoid.length = 0;
    for (const c of comboTexts) if (c?.visible) avoid.push(originRect({ x: 0, y: 0, w: 0, h: 0 }, c.x, c.y, c.originX, c.originY, c.displayWidth, c.displayHeight));
    const call = this.scene.registry.get(TAG_CALL_KEY) as HudRect | undefined;
    const callUp = !!call && call.w > 0;
    if (call && callUp) avoid.push(call);
    model.callUp = callUp;
    const total = model.numbers.length;
    const orbs = this.scene.registry.get(ORB_RECTS_KEY) as HudRect[] | undefined;
    // Status chips, charge chip, sky badge and join-in prompt are drawn over the numbers. Not among the `popCount` pops.
    for (const list of (this.scene.registry.get(CHIP_RECTS_KEY) as HudRect[][] | undefined) ?? []) {
      for (const c of list) Object.assign((this.obstacles[this.obstacleCount++] ??= { x: 0, y: 0, w: 0, h: 0 }), c, { number: false });
    }
    // Oldest first, so a newer number moves clear of an older one and an older number never jumps.
    for (let k = 0; k < total; k++) {
      const i = (model.nextSlot + k) % total;
      const n = model.numbers[i];
      let t = this.texts[i];
      if (!n?.live || numberHeld(n, callUp)) {
        t?.setVisible(false);
        continue;
      }
      // Under the status chips (102) and the round banner (110).
      t ??= this.texts[i] = hudText(this.scene, 24).setOrigin(0.5, 1).setDepth(HUD_TEXT);
      if (this.serials[i] !== n.serial) {
        this.serials[i] = n.serial;
        this.shift[i * 2] = 0;
        this.shift[i * 2 + 1] = 0;
        // Scaled hits are grey and smaller, counters gold and labelled: never colour alone.
        styleCombatText(t.setText(numberLabel(n.amount, n.counter)), n.scaled ? 'scaled' : n.counter ? 'counter' : 'number').setFontSize(n.scaled ? 28 : 38);
      }
      const p = from ? projectToHud(n.x, n.y, from, frame, this.projected) : this.projected;
      if (!from) { p.x = n.x; p.y = n.y; }
      const halfW = t.displayWidth / 2;
      const h = t.displayHeight;
      let baseY = p.y + numberRise(n.age, reduced);
      // A number whose path would cross the time-of-day chip floats up to its lower edge instead (it spawned at p.y).
      const hx = p.x + (this.shift[i * 2] ?? 0);
      const ceil = ceilUnderChip(NUMBER_TOP, this.scene.registry.get(HUD_AVOID_KEY) as HudRect[][] | undefined, hx - halfW, hx + halfW, p.y, h);
      if (ceil > NUMBER_TOP) baseY = Math.max(baseY, ceil + h + (reduced ? 0 : NUMBER_RISE_PX + numberRise(n.age, false)));
      if (h > this.numberH) this.numberH = h;
      const moved = clearOfPops(p.x + (this.shift[i * 2] ?? 0), baseY + (this.shift[i * 2 + 1] ?? 0), halfW, h, frame, this.obstacles, this.obstacleCount, this.cleared);
      this.shift[i * 2] = moved.x - p.x;
      this.shift[i * 2 + 1] = moved.y - baseY;
      const at = clampNumber(moved.x, moved.y, halfW, h, frame, avoid);
      // A number over an orb row is drawn under it, and under whatever already sits there.
      const y = orbs ? at.y + orbDrop(orbs, at.x - halfW, at.y - h, halfW * 2, h, ORB_CLEAR_GAP, [...this.obstacles.slice(0, this.obstacleCount), ...avoid]) : at.y;
      t.setPosition(at.x, y).setAlpha(numberAlpha(n.age) * dim * cutNumberFadeOf(this.scene.registry, y - h, y)).setVisible(true);
      const r = (this.obstacles[this.obstacleCount] ??= { x: 0, y: 0, w: 0, h: 0 });
      bottomCentreRect(r, at.x, y, halfW, h);
      r.number = true;
      this.obstacleCount++;
    }
  }

  /** Scene shutdown: drop the pooled texts and per-match memory. */
  destroy(): void {
    for (const t of this.texts) t?.destroy();
    this.texts = [];
    this.serials = [];
    this.numberH = NUMBER_H_MIN;
    this.popCount = 0;
    this.obstacleCount = 0;
  }
}
