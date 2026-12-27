import type Phaser from 'phaser';
import { coreDisplayWidth, viewHeight } from '../boot/viewport';
import type { ComboProbe } from '../platform/test-hook';
import { CHIP_RECTS_KEY, COMBO_RECTS_KEY, comboAlpha, comboLabel, comboScale, projectToHud, type ArcadeHudModel, type HudRect } from './arcade-hud';
import { HUD_WIDTH } from './bars';
import { comboCutFadeOf } from './combo-cut';
import { styleCombatText } from './combat-text';
import { ORB_CLEAR_GAP, ORB_RECTS_KEY, orbDrop } from './orb-clear';
import { COMBO_GAP, comboMode, newPlaceOut, newPlaceState, numberLane, placeCombo, resetPlaceState, stuckAlpha, stuckMix, type NumberLane, type PlaceInput } from './combo-anchor';
import type { PlaceOut, PlaceState } from './combo-anchor';
import { hudText, type HudFlags } from './hud-ctx';
import { JOIN_IN_ID, hudOnPage, hudToDom, comboKey, comboRightX } from './hud-math';
import type { HudNumbers } from './hud-numbers';
import { benchChipCeil, coveredBy, comboProbeEntry, textBox } from './hud-combo-probe';
import { chipSize, tagPill } from './slim-hud';
import { HUD_LABEL, HUD_TEXT } from './hud-depths';

/** Combo counter anchor under each side's bars (logical px). */
const COMBO_Y = 110;
const COMBO_MARGIN = 24;
/** No counter row reaches below this: chrome that starts lower (the training page's fullscreen button) is not in the way. */
const COMBO_ROWS_BOTTOM = 360;
const TEAMS = [0, 1] as const;

interface ComboTrace { headX: number; headY: number; ax: number; ay: number; s: number; baseX: number; baseY: number; fresh: boolean }
const newTrace = (): ComboTrace => ({ headX: 0, headY: 0, ax: 0, ay: 0, s: 1, baseX: 0, baseY: 0, fresh: false });

/** X of a counter's fixed band slot: the left margin for team 0, the right edge (left of the pause button) for team 1. */
export const comboBandX = (team: 0 | 1, pauseLeft: number | undefined): number => (team === 0 ? COMBO_MARGIN : comboRightX(HUD_WIDTH, COMBO_MARGIN, pauseLeft));

/** The team-0 counter's rect as an obstacle for team 1 (centred on `targetX`, bottom at `targetY`); fills and returns `into`. */
export const peerComboRect = (targetX: number, targetY: number, w: number, h: number, into: NumberLane): HudRect => {
  into.x = targetX - w / 2;
  into.y = targetY - h;
  into.w = w;
  into.h = h;
  return into;
};

const fillTrace = (tr: ComboTrace, headX: number, headY: number, c: { ax: number; ay: number }, s: number, baseY: number, fresh: boolean): void => {
  tr.headX = headX;
  tr.headY = headY;
  tr.ax = c.ax;
  tr.ay = c.ay;
  tr.s = s;
  tr.baseX = headX;
  tr.baseY = baseY;
  tr.fresh = fresh;
};

/** What the combo counters read from the scene (all shared by reference; the module never imports the scene). */
export interface HudComboDeps {
  readonly numbers: HudNumbers;
  /** The HUD camera's frame this frame (filled by the scene before the counters are placed). */
  readonly viewFrame: { x: number; y: number; w: number; h: number };
  /** Bench size per team (set by the scene's update loop). */
  readonly benchCount: readonly number[];
  /** Calls `fn` with each name/life label and SUPER label (the ceiling's text furniture). */
  readonly eachCeilText: (fn: (t: Phaser.GameObjects.Text | undefined) => void) => void;
  /** The Arena camera's world view, when it is wired. */
  readonly arenaView: () => HudRect | undefined;
}

/** Arcade combo counters: placement (anchored over the victim, or the fixed slot under the bars), the ceiling, the probe and the published rects. */
export class HudCombo {
  texts: (Phaser.GameObjects.Text | undefined)[] = [];
  private keys: number[] = [];
  /** Per team: the counter's placement memory, last result and scratch rects (anchored mode; all reused every frame). */
  private readonly placeStates: [PlaceState, PlaceState] = [newPlaceState(), newPlaceState()];
  private readonly placeOuts: [PlaceOut, PlaceOut] = [newPlaceOut(), newPlaceOut()];
  private readonly lanes: [NumberLane, NumberLane] = [{ x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, w: 0, h: 0 }];
  private readonly spots: [NumberLane, NumberLane] = [{ x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, w: 0, h: 0 }];
  private readonly avoid: [HudRect[], HudRect[]] = [[], []];
  private readonly modes: ['anchored' | 'band', 'anchored' | 'band'] = ['band', 'band'];
  private readonly serials: [number, number] = [-1, -1];
  private readonly stuckMixes: [number, number] = [0, 0];
  private readonly wasAnchored: [boolean, boolean] = [false, false];
  private readonly trace: [ComboTrace, ComboTrace] = [newTrace(), newTrace()];
  private readonly ceilRects: { x: number; y: number; w: number; h: number }[] = [];
  private ceilCount = 0;
  private readonly placeIn: PlaceInput;
  private readonly projected = { x: 0, y: 0 };

  constructor(private readonly scene: Phaser.Scene, private readonly flags: HudFlags, private readonly deps: HudComboDeps) {
    this.placeIn = { headX: 0, b0: 0, w: 0, h: 0, frame: deps.viewFrame, ceilRects: this.ceilRects, ceilCount: 0, obstacles: [], count: 0, fresh: false, reduced: false, dtMs: 0 };
  }

  /** Place both sides' counters for this frame. */
  placeAll(model: ArcadeHudModel, from: HudRect | undefined, frame: HudRect, hudAvoid: HudRect[][] | undefined, dim: number, reduced: boolean): void {
    for (const team of TEAMS) this.placeComboText(model, team, from, frame, hudAvoid, dim, reduced);
  }

  /**
   * One side's combo counter. Desktop with an anchor: over the victim's head, solved by `placeCombo` (clear of pops, call-outs, the number
   * lane, the other counter, the terrain badge and under the HUD furniture). Otherwise (touch, phone HUD, no anchor yet) the fixed slot under the bars.
   */
  private placeComboText(model: ArcadeHudModel, team: 0 | 1, from: HudRect | undefined, frame: HudRect, hudAvoid: HudRect[][] | undefined, dim: number, reduced: boolean): void {
    const { numbers } = this.deps;
    const c = model.combos[team];
    let t = this.texts[team];
    if (c.hits === 0) {
      t?.setVisible(false);
      resetPlaceState(this.placeStates[team]);
      this.wasAnchored[team] = false;
      this.stuckMixes[team] = 0;
      this.modes[team] = 'band';
      return;
    }
    t ??= this.texts[team] = styleCombatText(hudText(this.scene, 28), 'combo')
      .setOrigin(team === 0 ? 0 : 1, 0)
      .setAlign(team === 0 ? 'left' : 'right')
      .setPosition(team === 0 ? COMBO_MARGIN : HUD_WIDTH - COMBO_MARGIN, COMBO_Y);
    const key = comboKey(c.hits, c.damage);
    if (this.keys[team] !== key) {
      this.keys[team] = key;
      t.setText(comboLabel(c.hits, c.damage));
    }
    const mode = comboMode(c.anchored && !!from);
    if (mode !== this.modes[team]) {
      this.modes[team] = mode;
      if (mode === 'anchored') t.setOrigin(0.5, 1).setAlign('center').setDepth(HUD_TEXT);
      else t.setOrigin(team === 0 ? 0 : 1, 0).setAlign(team === 0 ? 'left' : 'right').setDepth(HUD_LABEL);
    }
    if (mode === 'band' || !from) {
      this.wasAnchored[team] = false;
      this.placeBand(t, team, c, 1, reduced);
      return;
    }
    const s = frame.w / from.w;
    const head = projectToHud(c.ax, c.ay, from, frame, this.projected);
    const headX = head.x;
    const headY = head.y;
    const lane = numberLane(frame.x + ((c.laneX - from.x) / from.w) * frame.w, headY, s, numbers.numberH, this.lanes[team]);
    const b0 = lane.y - COMBO_GAP;
    const obs = this.avoid[team];
    obs.length = 0;
    for (let i = 0; i < numbers.popCount; i++) obs.push(numbers.obstacles[i] as HudRect);
    obs.push(lane);
    if (team === 1 && this.modes[0] === 'anchored' && model.combos[0].hits > 0) {
      const o = this.placeOuts[0];
      obs.push(peerComboRect(o.targetX, o.targetY, this.texts[0]?.width ?? 0, this.texts[0]?.height ?? 0, this.spots[0]));
    }
    if (hudAvoid) for (const list of hudAvoid) for (const r of list) obs.push(r);
    for (const r of this.orbRows() ?? []) obs.push(r);
    const fresh = this.serials[team] !== c.serial || !this.wasAnchored[team];
    const out = placeCombo(this.placeStates[team], this.fillPlaceIn(headX, b0, t, frame, obs, fresh, reduced), lane, this.placeOuts[team]);
    this.serials[team] = c.serial;
    this.wasAnchored[team] = true;
    fillTrace(this.trace[team], headX, headY, c, s, b0, fresh);
    if (out.stuck && hudAvoid && coveredBy(hudAvoid, out.x, out.y, t.width, t.height)) {
      // Stuck under a tutorial lesson card: take the band slot (clear of the card) at full strength instead of a faint, overlapped counter.
      this.stuckMixes[team] = 0;
      this.modes[team] = 'band';
      t.setOrigin(team === 0 ? 0 : 1, 0).setAlign(team === 0 ? 'left' : 'right').setDepth(HUD_LABEL);
      this.placeBand(t, team, c, dim, reduced);
      return;
    }
    const mix = (this.stuckMixes[team] = stuckMix(this.stuckMixes[team], out.stuck, this.flags.frameMs, reduced));
    const alpha = comboAlpha(c) * dim;
    const scale = Math.min(comboScale(c, reduced), out.popMax);
    // A counter that fits nowhere (or is still easing) is drawn where it is, so it is moved off the orbs here, and past the numbers there.
    const orbs = this.orbRows();
    const down = orbs ? orbDrop(orbs, out.x - (t.width * scale) / 2, out.y - t.height * scale, t.width * scale, t.height * scale, ORB_CLEAR_GAP, obs.slice(0, numbers.popCount)) : 0;
    t.setPosition(out.x, out.y + down)
      .setScale(scale)
      .setAlpha(stuckAlpha(alpha, mix))
      .setVisible(true);
    t.setAlpha(t.alpha * comboCutFadeOf(this.scene.registry, t.y, t.originY, t.displayHeight));
  }

  /** The drawn magic orb rows, one per team; undefined while no orbs are drawn (then nothing moves). */
  private orbRows(): readonly HudRect[] | undefined {
    return this.scene.registry.get(ORB_RECTS_KEY) as HudRect[] | undefined;
  }

  /** Fill the shared placement input for one counter (reused every frame). */
  private fillPlaceIn(headX: number, b0: number, t: Phaser.GameObjects.Text, frame: HudRect, obs: HudRect[], fresh: boolean, reduced: boolean): PlaceInput {
    const inp = this.placeIn;
    inp.headX = headX;
    inp.b0 = b0;
    inp.w = t.width;
    inp.h = t.height;
    inp.frame = frame;
    inp.ceilCount = this.ceilCount;
    inp.obstacles = obs;
    inp.count = obs.length;
    inp.fresh = fresh;
    inp.reduced = reduced;
    inp.dtMs = this.flags.frameMs;
    return inp;
  }

  /** Put a counter in its fixed band slot under the bars (position, scale, alpha times `dim`, cut fade). */
  private placeBand(t: Phaser.GameObjects.Text, team: 0 | 1, c: ArcadeHudModel['combos'][0 | 1], dim: number, reduced: boolean): void {
    const orbs = this.orbRows()?.[team];
    t.setPosition(comboBandX(team, this.pauseLeft()), orbs ? orbs.y + orbs.h + ORB_CLEAR_GAP : COMBO_Y);
    t.setScale(comboScale(c, reduced)).setAlpha(comboAlpha(c) * dim).setVisible(true);
    t.setAlpha(t.alpha * comboCutFadeOf(this.scene.registry, t.y, t.originY, t.displayHeight));
  }

  /** The HUD furniture an anchored counter stays under, in `ceilRects`: status chips, name/life labels, SUPER labels, bench chips, the tag pill and the join-in prompt. */
  buildCeil(): void {
    let n = 0;
    const add = (x: number, y: number, w: number, h: number): void => {
      const r = (this.ceilRects[n] ??= { x: 0, y: 0, w: 0, h: 0 });
      r.x = x;
      r.y = y;
      r.w = w;
      r.h = h;
      n++;
    };
    const chips = this.scene.registry.get(CHIP_RECTS_KEY) as HudRect[][] | undefined;
    if (chips) for (const list of chips) for (const r of list) add(r.x, r.y, r.w, r.h);
    const addText = (t: Phaser.GameObjects.Text | undefined): void => {
      if (t?.visible && t.alpha > 0 && t.text !== '') add(t.x - t.originX * t.displayWidth, t.y - t.originY * t.displayHeight, t.displayWidth, t.displayHeight);
    };
    this.deps.eachCeilText(addText);
    for (const team of TEAMS) {
      const bench = this.deps.benchCount[team] ?? 0;
      for (let i = 0; i < bench; i++) {
        benchChipCeil(team, i, add);
      }
      if (bench > 0) {
        const pill = tagPill(team);
        add(pill.x, pill.wordY - 6, pill.w, chipSize());
      }
    }
    this.addPrompt(add);
    this.ceilCount = n;
  }

  /** The DOM "Press to join in" prompt in HUD px, while it shows (it is hidden under the super cut-in band). */
  private addPrompt(add: (x: number, y: number, w: number, h: number) => void): void {
    const prompt = typeof document === 'undefined' ? null : document.getElementById(JOIN_IN_ID);
    if ((globalThis as { tteTmpBefore?: boolean }).tteTmpBefore === true) return;
    if (!prompt || prompt.style.visibility === 'hidden') return;
    const { hudLeft, hudTop, k } = hudOnPage(this.scene.game.canvas.getBoundingClientRect(), coreDisplayWidth(this.scene), viewHeight(this.scene));
    const r = prompt.getBoundingClientRect();
    add((r.left - hudLeft) / k, (r.top - hudTop) / k, r.width / k, r.height / k);
  }

  /** Test probe: one entry per visible combo counter with its placement, the lane, ceiling and obstacles, in Hud px (and `css` in page px). */
  boxes(arcade: ArcadeHudModel | undefined): ComboProbe[] {
    const page = hudOnPage(this.scene.game.canvas.getBoundingClientRect(), coreDisplayWidth(this.scene), viewHeight(this.scene));
    const out: ComboProbe[] = [];
    for (const team of TEAMS) {
      const t = this.texts[team];
      const c = arcade?.combos[team];
      if (!t?.visible || !c) continue;
      const box = textBox(t);
      out.push(comboProbeEntry({
        team, combo: c, box, scale: t.scaleX, alpha: t.alpha, mode: this.modes[team], out: this.placeOuts[team], state: this.placeStates[team],
        trace: this.trace[team], lane: this.lanes[team], numberH: this.deps.numbers.numberH, avoid: this.avoid[team], frame: this.deps.viewFrame,
        view: this.deps.arenaView() ?? { x: 0, y: 0, w: 0, h: 0 }, css: hudToDom(box, page),
      }));
    }
    return out;
  }

  /** The visible combo readouts' rects, for the TAG! call to slide clear of (one reused array under COMBO_RECTS_KEY). */
  publishRects(): void {
    let rects = this.scene.registry.get(COMBO_RECTS_KEY) as HudRect[] | undefined;
    if (!rects) this.scene.registry.set(COMBO_RECTS_KEY, (rects = []));
    let n = 0;
    for (const c of this.texts) {
      if (!c?.visible) continue;
      const r = (rects[n] ??= { x: 0, y: 0, w: 0, h: 0 }) as { x: number; y: number; w: number; h: number };
      r.x = c.x - c.originX * c.displayWidth;
      r.y = c.y - c.originY * c.displayHeight;
      r.w = c.displayWidth;
      r.h = c.displayHeight;
      n++;
    }
    rects.length = n;
  }

  /**
   * Left edge in HUD logical px of the DOM chrome that can sit over the right combo counter, so the counter stays clear of it (undefined
   * when none does): the touch Pause button, and the fullscreen toggle when it reaches down to the counter's row (phones move it under
   * the HUD band, QA r79).
   */
  private pauseLeft(): number | undefined {
    const { hudLeft, hudTop, k } = hudOnPage(this.scene.game.canvas.getBoundingClientRect(), coreDisplayWidth(this.scene), viewHeight(this.scene));
    let left: number | undefined;
    for (const id of ['pauseButton', 'fullscreenToggle']) {
      const b = document.getElementById(id);
      if (!b || getComputedStyle(b).display === 'none') continue;
      const r = b.getBoundingClientRect();
      if (r.bottom <= hudTop + 0.5) continue; // in the strip above the canvas (portrait play)
      if (id === 'fullscreenToggle' && ((r.bottom - hudTop) / k <= COMBO_Y || (r.top - hudTop) / k >= COMBO_ROWS_BOTTOM)) continue;
      const l = (r.left - hudLeft) / k;
      left = left === undefined ? l : Math.min(left, l);
    }
    return left;
  }

  /** Scene shutdown: drop the texts and per-match memory. */
  destroy(): void {
    for (const t of this.texts) t?.destroy();
    this.texts = [];
    this.keys = [];
    this.scene.registry.remove(COMBO_RECTS_KEY);
    for (const t of TEAMS) {
      resetPlaceState(this.placeStates[t]);
      this.modes[t] = 'band';
      this.serials[t] = -1;
      this.wasAnchored[t] = false;
      this.stuckMixes[t] = 0;
    }
  }
}
