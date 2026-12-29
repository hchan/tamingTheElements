import Phaser from 'phaser';
import { coreDisplayWidth, crisp, followFontPx, phoneBoost } from '../boot/viewport';
import {
  CHARGE_DASH, METER_W, METER_Y, SEGMENT_H, SEGMENT_W, meterCaption, meterFlashAlpha, readyGlow,
  meterLabelY, meterSegments, meterX, type ArcadeHudModel,
} from './arcade-hud';
import { dashSegments, mainBar, sideOffset, type HudCharacter } from './bars';
import {
  CHIP_Y as BENCH_CHIP_Y, getChipDrop, setChipDrop, SLIM_BAR_Y, SLIM_LINE_MAX, slimBar, SLIM_ROW_B,
} from './slim-hud';
import { LOGICAL_WIDTH } from '../boot/viewport';
import { fitLifeLabel } from './life-label-fit';
import { HUD_FONT, hudText, type HudFlags } from './hud-ctx';
import { setTextColor } from './text-color';
import { HUD_TEXT } from './hud-depths';

/** Hyper meter fill (high contrast: white) and the gap between the meter and its bar-count label. */
const METER_COLOR = 0x4fc3ff;
const METER_LABEL_GAP = 8;
/** Wrap width of the story health words: they start at x 120 (and 760), the bench pictures at x 215 (and 855). */
const STORY_LABEL_WRAP = 90;
/** Largest phone boost for the slim Arcade HUD text (life line, SUPER label): about 12 CSS px at 844x390 (qa-r15: was 1.4 and an unboosted SUPER, 6 px), still clear of the bars. */
const PHONE_ARCADE_BOOST = 1.7;
/** Canvas width (CSS px of the 1280 box) from which the slim Arcade HUD text needs no boost. */
const SLIM_TEXT_REF_CSS_PX = 1100;

/** The SUPER label's own phone boost cap: between the life bar and the bench portraits there is room for about 21 logical px of text (qa-r12: at 1.7 it sat on the portraits; `meterLabelY` now lifts it clear, so r20 raised it to 1.7 again for ~11 CSS px on a phone). */
const SUPER_LABEL_BOOST = 1.95;
const TEAMS = [0, 1] as const;

/**
 * The name/life line beside each bar and the SUPER meter with its label: creation, fitting to the free width (phone and portrait
 * steps) and drawing. Labels and meter texts share the "tight" and row-y state, so they live in one module.
 */
export class HudLifeRow {
  labels: Phaser.GameObjects.Text[] = [];
  meterTexts: (Phaser.GameObjects.Text | undefined)[] = [];
  /** Centre y of the SUPER segments and label: the plain METER_Y row, (set by `dropChips`). */
  private meterRowY = METER_Y + SEGMENT_H / 2;
  private readonly meterTight: boolean[] = [false, false];
  /** The slim HUD's words (set by `createLabels`). */
  private arcadeRow = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly flags: HudFlags,
    private readonly getModel: () => ArcadeHudModel | undefined,
  ) {}

  /** One text per side next to the bar: health state in words, so it never depends on red versus green. */
  createLabels(arcade: boolean): void {
    const scene = this.scene;
    this.arcadeRow = arcade;
    // Larger on phones (the canvas is drawn about 0.3x there), wrapped to the free column left of the bench pictures, and outlined so it
    // reads on bright arenas without touching the bars beside it.
    this.labels = TEAMS.map((team) =>
      scene.add
        .text(
          arcade ? (team === 0 ? slimBar(0).minX : slimBar(1).maxX) : mainBar(sideOffset(team)).minX,
          arcade ? SLIM_ROW_B - 1 : 22,
          '',
          crisp(scene, {
            fontFamily: HUD_FONT,
            fontSize: `${String(this.labelPx())}px`,
            color: '#e6dfd0',
            fontStyle: 'bold',
            stroke: '#0a0806',
            strokeThickness: 2,
            ...(arcade ? {} : { wordWrap: { width: STORY_LABEL_WRAP } }),
          }),
        )
        .setOrigin(arcade && team === 1 ? 1 : 0, 0)
        .setDepth(HUD_TEXT),
    );
  }

  /** Scene shutdown: drop the labels and meter texts. */
  destroy(): void {
    for (const t of [...this.labels, ...this.meterTexts]) t?.destroy();
    this.labels = [];
    this.meterTexts = [];
  }

  /**
   * Re-sizes the words for the window as it is now (resized, or gone full screen). Call each frame before the life line is
   * fitted: `baseSize` is the size the fit steps down from (life-label-fit.ts).
   */
  followWindow(): void {
    const px = this.labelPx();
    for (const t of this.labels) if (followFontPx(t, px)) t.setData('baseSize', px);
    const meterPx = this.meterPx();
    for (const t of this.meterTexts) if (t) followFontPx(t, meterPx);
  }

  private labelPx(): number {
    return Math.round(this.arcadeRow ? 14 * this.arcadeBoost() : 16 * phoneBoost(this.scene, 2));
  }

  private meterPx(): number {
    return Math.round(12 * Math.min(this.superBoost(), SUPER_LABEL_BOOST));
  }

  /** Text multiplier for the slim Arcade HUD: 1 from SLIM_TEXT_REF_CSS_PX of (1280-box) canvas width up, to PHONE_ARCADE_BOOST (about 12 CSS px of text) on a phone. */
  private arcadeBoost(): number {
    const w = coreDisplayWidth(this.scene);
    return w > 0 ? Math.min(PHONE_ARCADE_BOOST, Math.max(1, SLIM_TEXT_REF_CSS_PX / w)) : 1;
  }

  /** The SUPER label's multiplier: the arcade boost's rule, but allowed past PHONE_ARCADE_BOOST (the label is short, so it can be the bigger text: about 12 CSS px on a 667 px phone). */
  private superBoost(): number {
    const w = coreDisplayWidth(this.scene);
    return w > 0 ? Math.max(1, SLIM_TEXT_REF_CSS_PX / w) : 1;
  }

  /** One life format on both sides: when one label had to drop "/max" to keep its whole name, the other drops it too (r103 P2: "286" beside "547/547"). */
  matchLifeFormat(): void {
    const [a, b] = this.labels;
    if (!a || !b || a.text === '' || b.text === '' || a.alpha < 1 || b.alpha < 1) return;
    const has = (t: string): boolean => /\d+\/\d+/.test(t);
    if (has(a.text) === has(b.text)) return;
    const l = has(a.text) ? a : b;
    l.setText(l.text.replace(/(\d+)\/\d+/, '$1'));
  }

  /** The SUPER label's words: `SUPER 33%`, or just `33%` when the life line needs the room. */
  private meterText(team: number, tight: boolean): string {
    const m = this.getModel()?.meters[team];
    return meterCaption(m?.value ?? 0, tight, m?.hold);
  }

  /**
   * The life line under the bar, fitted beside the SUPER label. When the name would be cut ("SINDAR...") the SUPER word goes first
   * (the label reads "0%" beside its segments), which usually frees room for the whole name (qa-r84 P5).
   */
  setSlimLabel(label: Phaser.GameObjects.Text, team: number, name: string, c: HudCharacter, twoVTwo = false): void {
    const m = this.meterTexts[team];
    const full = m ? this.meterText(team, false) : '';
    if (m && m.text !== full) m.setText(full);
    this.meterTight[team] = false;
    this.fitSlimLabel(label, team, name, c, twoVTwo);
    if (!m || (!label.text.includes('…') && label.text.includes(name.toUpperCase()))) return;
    this.meterTight[team] = true;
    m.setText(this.meterText(team, true));
    this.fitSlimLabel(label, team, name, c, twoVTwo);
  }

  /** The SUPER row sits at its plain METER_Y row and the bench chips at their plain top. */
  dropChips(): void {
    this.meterRowY = METER_Y + SEGMENT_H / 2;
    setChipDrop(0);
  }

  private fitSlimLabel(label: Phaser.GameObjects.Text, team: number, name: string, c: HudCharacter, twoVTwo = false): boolean {
    return fitLifeLabel(label, this.meterTexts[team], team, name, c, twoVTwo, coreDisplayWidth(this.scene) / LOGICAL_WIDTH);
  }

  /**
   * Hyper meter under the HUD, toward the centre: three segments, full ones solid and the filling one dashed, the bar
   * count as a number beside it (MAX when full), and a once-a-second fill pulse when full (steady with reduced motion).
   */
  drawMeter(gfx: Phaser.GameObjects.Graphics, model: ArcadeHudModel, team: 0 | 1): void {
    const m = model.meters[team];
    const inner = team === 0 ? slimBar(0).maxX : slimBar(1).minX;
    const x = meterX(team, inner);
    const color = this.flags.highContrast ? 0xffffff : METER_COLOR;
    const mid = this.meterRowY;
    const top = mid - SEGMENT_H / 2;
    const alpha = meterFlashAlpha(m, this.flags.reduceMotion);
    for (const seg of meterSegments(m.value, x)) {
      gfx.fillStyle(0x000000, 0.6);
      gfx.fillRect(seg.x, top, SEGMENT_W, SEGMENT_H);
      if (seg.full) {
        gfx.fillStyle(color, alpha);
        gfx.fillRect(seg.x, top, SEGMENT_W, SEGMENT_H);
      } else if (seg.fill > 0) {
        gfx.lineStyle(SEGMENT_H, color, 1);
        for (const [x0, x1] of dashSegments(seg.x, seg.x + seg.fill, CHARGE_DASH)) gfx.lineBetween(x0, mid, x1, mid);
      }
      // Dark then light outline, so the segments read on both bright and dark arenas.
      gfx.lineStyle(3, 0x000000, 1);
      gfx.strokeRect(seg.x, top, SEGMENT_W, SEGMENT_H);
      gfx.lineStyle(this.flags.highContrast ? 2 : 1, 0xffffff, 1);
      gfx.strokeRect(seg.x, top, SEGMENT_W, SEGMENT_H);
    }
    // Full meter (qa-r30, r31): a breathing glow round the segments (steady with reduced motion) and a gold label, so "ready" reads from across the screen.
    const ready = m.full > 0;
    if (ready) {
      const glow = this.flags.highContrast ? 0xffffff : 0xffe28a;
      const breathe = readyGlow(this.scene.time.now, this.flags.reduceMotion);
      for (const [grow, a] of [[9, 0.14], [6, 0.22], [3, 0.34], [1, 0.5]] as const) {
        gfx.lineStyle(2, glow, a * breathe).strokeRect(x - grow, top - grow, METER_W + grow * 2, SEGMENT_H + grow * 2);
      }
    }
    this.drawMeterLabel(team, x, mid, ready);
  }

  private drawMeterLabel(team: 0 | 1, x: number, mid: number, ready: boolean): void {
    const t = (this.meterTexts[team] ??= hudText(this.scene, this.meterPx())
      .setOrigin(team === 0 ? 1 : 0, 0.5)
      .setPosition(team === 0 ? x - METER_LABEL_GAP : x + METER_W + METER_LABEL_GAP, mid));
    const label = this.meterText(team, this.meterTight[team] === true); // named ("SUPER 0%"), so the segments are not mistaken for the round pips; just "0%" when the life line needs the room
    if (t.text !== label) t.setText(label);
    setTextColor(t, ready ? (this.flags.highContrast ? '#ffffff' : '#ffe28a') : '#e0d8c6');
    // Phones: the boosted label must not reach the bench portraits under it (qa-r8/r12 open item).
    t.setY(meterLabelY(mid, t.height, BENCH_CHIP_Y + getChipDrop(), SLIM_BAR_Y + SLIM_LINE_MAX / 2));
  }
}
