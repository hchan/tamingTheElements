import type Phaser from 'phaser';
import { crisp, followFontPx, phoneBoost } from '../boot/viewport';
import { getPrefs } from '../platform/a11y/prefs';
import { lookup } from '../views/projectile-view';
import { wearAiIcon } from './ability-icon-art';
import { HUD_FONT } from './hud-ctx';
import { HUD_EDGE_DIM } from './hud-math';
import { SLOT_LABEL_BOOST_MAX } from './action-bar-layout';
import { RUN_BREAK_NOTE } from './run-break';
import { ACTION_SHEET, COOLDOWN_COLOR, ICON_FRAME, ICON_PAD, READY_FLASH_COLOR, SHEET_CELL, SHEET_COLS, SLOT_SIDE, fitIcon, fitTextScale, gradedTexture, slotParts, slotWord, type ActionSlot, type CooldownLook, type GroupHeader } from './action-bar';

/** Longest note Player 2's small mirrored box draws by name; a longer one with a number drops to the number. */
const MIRROR_NOTE_MAX = 9;
/** Player 2's note: a long one drops to its count, timer or percent ("Rime Urchin 0/2" -> "0/2"), and two words stack
 *  ("Run Away"), a refusal keeps only its reason ("stunned"), so the key and note are not shrunk to a smear. Player 1's bar keeps one line. */
const mirrorNote = (note: string): string => {
  if (note === RUN_BREAK_NOTE) return 'Break\nfree';
  const last = note.slice(note.lastIndexOf(' ') + 1);
  if (note.startsWith("Can't ") || (note.length > MIRROR_NOTE_MAX && (/\d/.test(last) || last === 'full'))) return last;
  return note.replace(' ', '\n');
};

/** Where the 1280x720 screen sits in world px: top-left `x`,`y` and world px per logical px (`scale`). Identity for a fixed camera. */
export interface ScreenBox {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}
export const IDENTITY: ScreenBox = { x: 0, y: 0, scale: 1 };
/** High contrast slot frames: ready is white and thick, waiting is grey and thin, so width and brightness both say it. */
const READY_FRAME_HC = 0xffffff;
const WAIT_FRAME_HC = 0x9a9a9a;

/** Slot art (icons, key/label text, cooldown shading, group headers) split out of `ActionBarView`; the view extends this and supplies `gfx`. */
export abstract class ActionBarSlotArt {
  protected abstract readonly gfx: Phaser.GameObjects.Graphics;

  constructor(
    protected readonly scene: Phaser.Scene,
    protected readonly styled: boolean,
    protected readonly mirror: boolean,
  ) {}

  protected readonly texts: Phaser.GameObjects.Text[] = [];
  /** Dressed bar only: the label under each icon (the key stays in `texts`). */
  protected readonly notes: Phaser.GameObjects.Text[] = [];
  protected readonly noteColor = new Map<Phaser.GameObjects.Text, string>();
  protected readonly icons: Phaser.GameObjects.Image[] = [];
  protected readonly headerTexts: Phaser.GameObjects.Text[] = [];
  protected reduced = false;
  /** The view re-reads it during the fight, so the system's contrast setting is followed like the rest of the HUD. */
  protected contrast = getPrefs().highContrast;

  /** Logical (screen) x/y to world, through the current screen box. */
  protected box: ScreenBox = IDENTITY;
  protected wx(x: number): number {
    return this.box.x + x * this.box.scale;
  }
  protected wy(y: number): number {
    return this.box.y + y * this.box.scale;
  }

  /** The dressed layout (Arcade main bar): key badge, centred icon, label strip. Mirrors and the plain legacy bar keep their own look. */
  protected dressed(): boolean {
    return this.styled && !this.mirror;
  }

  /** Group titles and the rule under each (prototype only; nothing is drawn for the flat bar). */
  protected drawHeaders(g: Phaser.GameObjects.Graphics, headers: readonly GroupHeader[]): void {
    headers.forEach((h, i) => {
      g.lineStyle(1, HUD_EDGE_DIM, 0.9);
      g.lineBetween(h.x, h.y + 14, h.x + h.w, h.y + 14);
      let t = this.headerTexts[i];
      if (!t) {
        t = this.scene.add.text(0, 0, '', crisp(this.scene, { fontFamily: HUD_FONT, fontSize: '13px', fontStyle: 'bold', color: '#a89f88' })).setDepth(101);
        this.headerTexts[i] = t;
      }
      if (t.text !== h.text) t.setText(h.text);
      t.setVisible(true).setPosition(this.wx(h.x + 2), this.wy(h.y)).setScale(this.box.scale);
    });
    for (let i = headers.length; i < this.headerTexts.length; i++) this.headerTexts[i]?.setVisible(false);
  }

  /** The ONE cooldown drawer: every box, whatever its kind, is shaded and flashed through here from `cooldownLook`. */
  protected drawCooldown(look: CooldownLook, s: ActionSlot): void {
    const g = this.gfx;
    const pts = look.fill;
    if (pts) {
      g.fillStyle(COOLDOWN_COLOR, look.fillAlpha);
      g.beginPath();
      g.moveTo(pts[0] ?? 0, pts[1] ?? 0);
      for (let n = 2; n + 1 < pts.length; n += 2) g.lineTo(pts[n] ?? 0, pts[n + 1] ?? 0);
      g.closePath();
      g.fillPath();
      // The sweep's leading edge: a bone line from the centre to where the shade ends, so progress reads at a glance.
      if (pts.length >= 6 && !this.reduced) {
        g.lineStyle(2, READY_FLASH_COLOR, 0.8);
        g.lineBetween(pts[2] ?? 0, pts[3] ?? 0, pts[4] ?? 0, pts[5] ?? 0);
      }
    }
    if (look.flashAlpha > 0) {
      g.fillStyle(READY_FLASH_COLOR, look.flashAlpha);
      g.fillRect(s.x, s.y, s.size, s.size);
      g.lineStyle(1 + Math.round(2 * look.pulse), READY_FLASH_COLOR, look.pulse);
      g.strokeRect(s.x, s.y, s.size, s.size);
    }
    // Over the view's own frame (dim on the panel while waiting); the highlighted (Snag ready) frame stays.
    if (this.contrast && !s.highlight) {
      const ready = s.progress >= 1 && !s.disabled;
      g.lineStyle(ready ? 4 : 2, ready ? READY_FRAME_HC : WAIT_FRAME_HC, 1);
      g.strokeRoundedRect(s.x + 1, s.y + 1, s.size - 2, s.size - 2, 2);
    }
  }

  /** The slot's icon: the character's sprite where it has one, else its cell on the generated `hud:actions` sheet (never graded: it is already grim). */
  protected drawIcon(i: number, s: ActionSlot): void {
    const icon = (this.icons[i] ??= this.scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(99));
    if (s.kind === 'ability' && wearAiIcon(icon, s.sprite, this.scene.textures, this.dressed() ? slotParts(s.x, s.y, s.size, s.label.length).icon : undefined, s, this.box.scale, (x) => this.wx(x), (y) => this.wy(y))) return;
    const found = lookup(s.sprite);
    if (found && this.scene.textures.exists(found.key)) {
      const key = this.styled ? gradedTexture(this.scene, found.key) : found.key;
      const tex = this.scene.textures.get(key);
      const [fx = 0, fy = 0, fw = 80, fh = 80] = found.entry.coords;
      if (!tex.has(ICON_FRAME)) tex.add(ICON_FRAME, 0, fx, fy, fw, fh);
      if (icon.texture.key !== key || icon.frame.name !== ICON_FRAME) icon.setTexture(key, ICON_FRAME);
      if (this.dressed()) {
        const a = slotParts(s.x, s.y, s.size, s.label.length).icon;
        const fit = fitIcon(fw, fh, Math.min(a.w, a.h));
        icon.setVisible(true).setPosition(this.wx(a.x + fit.dx), this.wy(a.y + (a.h - Math.min(a.w, a.h)) / 2 + fit.dy)).setDisplaySize(fit.w * this.box.scale, fit.h * this.box.scale);
        return;
      }
      const pad = this.styled ? ICON_PAD * (s.size / SLOT_SIDE) : 0;
      const fit = fitIcon(fw, fh, s.size - pad * 2);
      icon.setVisible(true).setPosition(this.wx(s.x + pad + fit.dx), this.wy(s.y + pad + fit.dy)).setDisplaySize(fit.w * this.box.scale, fit.h * this.box.scale);
      return;
    }
    if (s.icon < 0 || !this.scene.textures.exists(ACTION_SHEET)) {
      icon.setVisible(false);
      return;
    }
    const frame = `a${String(s.icon)}`;
    const tex = this.scene.textures.get(ACTION_SHEET);
    if (!tex.has(frame)) tex.add(frame, 0, (s.icon % SHEET_COLS) * SHEET_CELL, Math.floor(s.icon / SHEET_COLS) * SHEET_CELL, SHEET_CELL, SHEET_CELL);
    if (icon.texture.key !== ACTION_SHEET || icon.frame.name !== frame) icon.setTexture(ACTION_SHEET, frame);
    if (this.dressed()) {
      const a = slotParts(s.x, s.y, s.size, s.label.length).icon;
      const side = Math.min(a.w, a.h);
      icon.setVisible(true).setPosition(this.wx(a.x + (a.w - side) / 2), this.wy(a.y)).setDisplaySize(side * this.box.scale, side * this.box.scale);
      return;
    }
    icon.setVisible(true).setPosition(this.wx(s.x + 1), this.wy(s.y + 1)).setDisplaySize((s.size - 2) * this.box.scale, (s.size - 2) * this.box.scale);
  }

  /** Dressed bar: the key centred in its corner badge and the label centred in the strip, each shrunk (never past 1) to fit its own box. */
  protected dressedText(i: number, s: ActionSlot): void {
    const sized = (px: number): number => Math.round(px * phoneBoost(this.scene, SLOT_LABEL_BOOST_MAX));
    const style = (px: number, color: string): Phaser.Types.GameObjects.Text.TextStyle => crisp(this.scene, {
      fontFamily: HUD_FONT, fontSize: `${String(sized(px))}px`, fontStyle: 'bold', color, stroke: '#0a0806', strokeThickness: 2,
    });
    let key = this.texts[i];
    if (!key) {
      key = this.scene.add.text(0, 0, '', style(13, '#f0e8d4')).setOrigin(0.5, 0.5).setDepth(101);
      this.texts[i] = key;
    }
    let note = this.notes[i];
    if (!note) {
      note = this.scene.add.text(0, 0, '', style(14, '#e0d8c6')).setOrigin(0.5, 0.5).setDepth(101);
      this.notes[i] = note;
    }
    followFontPx(key, sized(13));
    followFontPx(note, sized(14));
    const p = slotParts(s.x, s.y, s.size, s.label.length);
    const fit = (t: Phaser.GameObjects.Text, w: number, h: number): number => Math.min(1, (w - 2) / Math.max(1, t.width), (h - 1) / Math.max(1, t.height));
    if (key.text !== s.label) key.setText(s.label);
    key.setVisible(s.label !== '').setPosition(this.wx(p.badge.x + p.badge.w / 2), this.wy(p.badge.y + p.badge.h / 2)).setScale(this.box.scale * fit(key, p.badge.w, p.badge.h));
    const word = slotWord(s);
    if (note.text !== word) note.setText(word);
    const lit = s.progress >= 1 && !s.disabled;
    const color = lit ? '#e8dfc8' : '#8d867a';
    if (this.noteColor.get(note) !== color) {
      note.setColor(color);
      this.noteColor.set(note, color);
    }
    note.setVisible(true).setPosition(this.wx(p.strip.x + p.strip.w / 2), this.wy(p.strip.y + p.strip.h / 2)).setScale(this.box.scale * fit(note, p.strip.w, p.strip.h));
  }

  protected text(i: number, s: ActionSlot): void {
    if (this.dressed()) {
      this.dressedText(i, s);
      return;
    }
    const sizePx = Math.round((this.mirror ? 14 : 16) * phoneBoost(this.scene, SLOT_LABEL_BOOST_MAX));
    let t = this.texts[i];
    if (!t) {
      const size = `${String(sizePx)}px`;
      t = this.scene.add.text(
        0, 0, '',
        crisp(this.scene, this.styled
          ? { fontFamily: HUD_FONT, fontSize: size, fontStyle: 'bold', color: '#e0d8c6', stroke: '#0a0806', strokeThickness: 3 }
          : { fontFamily: HUD_FONT, fontSize: size, fontStyle: 'bold', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }),
      );
      t.setDepth(101);
      this.texts[i] = t;
    }
    followFontPx(t, sizePx);
    const note = this.mirror ? mirrorNote(s.note) : s.note;
    const line = note === '' ? s.label : `${s.label}\n${note}`;
    if (t.text !== line) t.setText(line);
    // A note wider than its slot ("Trap 0/2", "Ember 12s") is squeezed to fit, so it never runs into the next slot's key or note.
    // Player 2's stacked key and two words are three lines, taller than the 52 px box: squeeze the height too.
    const tall = this.mirror ? (s.size - 2) / Math.max(1, t.height) : 1;
    const fit = Math.min(fitTextScale(t.width, s.size), tall);
    t.setVisible(true).setPosition(this.wx(s.x + (this.styled ? 5 : 2)), this.wy(s.y + (this.styled ? 2 : 0))).setScale(this.box.scale * fit);
  }
}
