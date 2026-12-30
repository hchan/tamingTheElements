import Phaser from 'phaser';
import type { RenderView } from '@core/index';
import { ELEMENT_COLORS } from '../fx/element-colors';
import { mute } from '../fx/grim-fx';
import { gradedHeroTexture } from '../fx/hero-grade';
import { lookup } from '../views/projectile-view';
import { elementMark } from './element-mark';
import { collectSide, type HudCharacter } from './bars';
import { tagHeld } from './tag-fx';
import { chipBar, chipRect, slimPortrait } from './slim-hud';
import type { HudFlags } from './hud-ctx';
import type { HudBarPainter } from './hud-bar-painter';
import { BENCH_HEAL_PIP_ALPHA, benchHealPip, benchHealPlus } from './bench-heal-ready';
import { layoutMarkerGlyphs } from './bench-marker-shapes';
import { BENCH_LABEL_PX, markerLabelSlot, type SupportMarker } from './bench-support-markers';
import type { RawBenchSupport } from './bench-support-events';
import { BenchSupportFeed } from './bench-support-feed';
import { HUD_TEXT } from './hud-depths';
import { PORTRAIT, PORTRAIT_Y, benchPortraitRect, fitPortrait, portraitX } from './hud-math';

const PORTRAIT_FRAME = 'portrait';
const TEAMS = [0, 1] as const;
const PORTRAIT_BACK = 0x070a12;
const PORTRAIT_BACK_CSS = '#070a12';
/** Portrait image depth: sits under the HUD text. */
const PORTRAIT_DEPTH = 99;
/** Saturation and lightness the element colour is muted to for portrait rings. */
export const RING_MUTE_SAT = 0.55;
export const RING_MUTE_LIGHT = 0.72;
/** Alpha of the portrait rings. */
export const RING_ALPHA = 0.9;
/** Alpha of the active portrait ring when the swap is not ready (no pulse). */
export const READY_PULSE_ALPHA = 0.95;

/** The muted element colour of a portrait ring. */
function ringTint(element: HudCharacter['element']): number {
  return mute(ELEMENT_COLORS[element], RING_MUTE_SAT, RING_MUTE_LIGHT);
}

/** The pooled portrait images (active heroes, then bench chips) and their frames, marks and crosses. */
export class HudPortraits {
  private images: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly flags: HudFlags,
    private readonly bars: HudBarPainter,
    /** The dark backing plate layer (owned by the scene). */
    private readonly back: () => Phaser.GameObjects.Graphics | undefined,
  ) {}

  /** Support markers per bench slot of each team (rebuilt each frame from the support feed). */
  readonly benchMarkers: SupportMarker[][][] = [[[], [], [], []], [[], [], [], []]];

  private feed = new BenchSupportFeed();
  /** Pooled number texts, one per marker row of each bench slot (key `team.slot.row`). */
  private readonly labels = new Map<string, Phaser.GameObjects.Text>();

  /** Reads the Arena's feed (sim bench support events) instead of the private one. */
  useFeed(feed: BenchSupportFeed): void {
    this.feed = feed;
  }

  /** Replaces the support events the chips show (the `__TTE__.benchSupport` test hook). */
  setSupportEvents(raw: readonly RawBenchSupport[]): void {
    this.feed.clear();
    this.feed = new BenchSupportFeed();
    this.feed.push(raw);
  }

  /** Once per frame before drawing: rebuilds `benchMarkers` for `tick` and hides last frame's numbers. */
  refreshMarkers(tick: number): void {
    for (const t of this.labels.values()) t.setVisible(false);
    const grid = this.feed.markers(tick, this.flags.reduceMotion);
    for (const team of TEAMS) for (let slot = 0; slot < 4; slot++) {
      const row = this.benchMarkers[team];
      if (row) row[slot] = grid[team]?.[slot] ?? [];
    }
  }

  /** Visible number labels keyed `team.slot.row` (test probe: which bench chip shows which number). */
  labelEntries(): Record<string, string> {
    return Object.fromEntries([...this.labels].filter(([, t]) => t.visible).map(([k, t]) => [k, t.text]));
  }

  /** The text of the visible number labels (test probe). */
  labelTexts(): string[] {
    return [...this.labels.values()].filter((t) => t.visible).map((t) => t.text);
  }

  create(): void {
    this.images = [...TEAMS, ...TEAMS.flatMap((t) => [t, t, t, t])].map(() => this.scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(PORTRAIT_DEPTH).setVisible(false));
  }

  destroy(): void {
    for (const im of this.images) im.destroy();
    this.images = [];
    for (const t of this.labels.values()) t.destroy();
    this.labels.clear();
    this.feed.clear();
    this.feed = new BenchSupportFeed();
  }

  /** A side with no active hero: its portrait and bench pictures go. */
  hideTeam(team: number): void {
    this.images[team]?.setVisible(false);
    this.hideChips(team);
  }

  private hideChips(team: number): void {
    for (let k = 0; k < 4; k++) this.images[TEAMS.length + team * 4 + k]?.setVisible(false);
  }

  /** Arcade bench chip: a 68 px portrait with its element mark, a life bar under it, and a gold pulsing frame when a tag would work now (dimmed with a cross when down). */
  drawChip(gfx: Phaser.GameObjects.Graphics, view: RenderView | undefined, team: number, i: number, c: HudCharacter): void {
    const r = chipRect(team, i);
    this.back()?.fillStyle(PORTRAIT_BACK, 0.85).fillRect(r.x - 2, r.y - 2, r.size + 4, r.size + 4);
    const im = this.images[TEAMS.length + team * 4 + i];
    this.placePortrait(im, c, r.x, r.y, r.size, team === 1);
    im?.setAlpha(c.dead ? 0.35 : 1);
    const bar = view?.actionBar(team);
    const ready = !c.dead && !!bar && bar.swapReadyTick <= bar.tick && !tagHeld(view?.arcade()?.swapBlock(team === 1 ? 1 : 0) ?? 0);
    const pulse = ready && !this.flags.reduceMotion ? 0.6 + 0.4 * Math.abs(((this.scene.time.now % 1000) - 500) / 500) : 1;
    // High contrast keeps "ready" apart from "waiting" by width and brightness (the pulse alone stops under reduce motion).
    const hc = this.flags.highContrast;
    const width = hc ? (ready ? 5 : 3) : ready ? 3 : 2;
    const color = c.dead ? 0x777777 : hc ? (ready ? 0xffffff : 0x9a9a9a) : ready ? 0xb39653 : ringTint(c.element);
    gfx.lineStyle(width, color, ready ? pulse : READY_PULSE_ALPHA);
    gfx.strokeRect(r.x - 2, r.y - 2, r.size + 4, r.size + 4);
    this.drawMark(gfx, c.element, r.x + 8, r.y + r.size - 8, 4);
    if (c.dead) {
      gfx.lineStyle(3, 0xff5a4a, 1);
      gfx.lineBetween(r.x + 4, r.y + 4, r.x + r.size - 4, r.y + r.size - 4);
      gfx.lineBetween(r.x + 4, r.y + r.size - 4, r.x + r.size - 4, r.y + 4);
    }
    this.drawMarkers(gfx, team, i, r);
    this.drawHealPip(gfx, view, team, c, r);
    const cb = chipBar(team, i);
    this.bars.drawBar(gfx, cb, c, false);
    // The same lost-life ghost as the main bar (a hero hit just before it tagged out keeps its trail on the bench chip).
    this.bars.drawTrail(gfx, cb, c);
  }

  /** Small heal plus in the chip's top corner: bright when a bench heal would be cast, dim while cooling or short of an orb (static; white under high contrast). */
  private drawHealPip(gfx: Phaser.GameObjects.Graphics, view: RenderView | undefined, team: number, c: HudCharacter, r: { x: number; y: number; size: number }): void {
    const arcade = view?.arcade();
    if (!view || !arcade) return;
    // The heal goes to one hero only: the first living one on the bench (the sim's `partnerId`), so in 3v3 the other chip wears no plus.
    if (collectSide(view, team).bench.find((b) => !b.dead)?.id !== c.id) return;
    const st = arcade.benchHealState(team);
    const magic = view.magicCleanse ? arcade.magic[team === 1 ? 1 : 0] : undefined;
    const pip = benchHealPip({ readyIn: arcade.supportReadyIn(team), hasPartner: st.hasPartner, full: st.full, dead: c.dead, magic });
    if (!pip) return;
    const cx = r.x + r.size - 8;
    const cy = r.y + 8;
    const a = BENCH_HEAL_PIP_ALPHA[pip];
    gfx.fillStyle(PORTRAIT_BACK, 0.9 * a).fillCircle(cx, cy, 8);
    gfx.lineStyle(3, this.flags.highContrast ? 0xffffff : 0x6fd37a, a);
    for (const [x1, y1, x2, y2] of benchHealPlus(cx, cy, 4)) gfx.lineBetween(x1, y1, x2, y2);
  }

  /** Heart, arrow or drop glyphs on a bench chip (shape-coded; the reduced-motion variant is already static in the markers). */
  private drawMarkers(gfx: Phaser.GameObjects.Graphics, team: number, slot: number, chip: { x: number; y: number; size: number }): void {
    const markers = this.benchMarkers[team]?.[slot];
    if (!markers?.length) return;
    for (const g of layoutMarkerGlyphs(markers, chip, 6)) {
      const pts: Phaser.Math.Vector2[] = [];
      for (let k = 0; k + 1 < g.points.length; k += 2) pts.push(new Phaser.Math.Vector2(g.points[k], g.points[k + 1]));
      gfx.fillStyle(PORTRAIT_BACK, g.alpha * 0.85).fillCircle(pts.reduce((a, p) => a + p.x, 0) / pts.length, pts.reduce((a, p) => a + p.y, 0) / pts.length, 8);
      gfx.fillStyle(0xffffff, g.alpha).fillPoints(pts, true);
    }
    // The number is the second half of the cue (shape plus number): a right-hand column on the chip, one row per marker.
    markers.forEach((m, i) => {
      const key = `${String(team)}.${String(slot)}.${String(i)}`;
      let t = this.labels.get(key);
      if (!t) {
        t = this.scene.add.text(0, 0, '', { fontFamily: 'sans-serif', fontSize: `${String(BENCH_LABEL_PX)}px`, color: '#ffffff', stroke: PORTRAIT_BACK_CSS, strokeThickness: 3 }).setOrigin(1, 0).setDepth(HUD_TEXT);
        this.labels.set(key, t);
      }
      const at = markerLabelSlot(chip, i);
      t.setText(m.label).setPosition(at.x, at.y).setAlpha(m.alpha).setVisible(true);
    });
  }

  /** Arcade: the active hero's picture at the end of its health bar (`arcadeAvatar`), in an element-coloured frame. */
  drawArcadeAvatar(gfx: Phaser.GameObjects.Graphics, team: number, c: HudCharacter): void {
    const a = slimPortrait(team);
    // At a round end every hero counts as bench, one more than after the restart: clear last frame's chips, drawChip shows the current ones.
    this.hideChips(team);
    this.back()?.fillStyle(PORTRAIT_BACK, 0.78).fillRoundedRect(a.x - 2, a.y - 2, a.size + 4, a.size + 4, 4);
    this.placePortrait(this.images[team], c, a.x, a.y, a.size, team === 1);
    gfx.lineStyle(this.flags.highContrast ? 3 : 2, this.flags.highContrast ? 0xffffff : ringTint(c.element), RING_ALPHA);
    gfx.strokeRoundedRect(a.x - 2, a.y - 2, a.size + 4, a.size + 4, 4);
    this.drawMark(gfx, c.element, a.x + 8, a.y + 8, 6);
  }

  /** Element silhouette (white on a dark chip) so identity is never the frame colour alone: see `elementMark`. */
  private drawMark(gfx: Phaser.GameObjects.Graphics, element: HudCharacter['element'], x: number, y: number, r: number): void {
    gfx.fillStyle(PORTRAIT_BACK, 0.9).fillCircle(x, y, r + 3);
    gfx.lineStyle(2, 0xffffff, 1).fillStyle(0xffffff, 1);
    const m = elementMark(element, r);
    const at = (flat: readonly number[]): Phaser.Math.Vector2[] => {
      const out: Phaser.Math.Vector2[] = [];
      for (let k = 0; k + 1 < flat.length; k += 2) out.push(new Phaser.Math.Vector2(x + (flat[k] ?? 0), y + (flat[k + 1] ?? 0)));
      return out;
    };
    if (m.kind === 'circle') gfx.fillCircle(x, y, m.r);
    else if (m.kind === 'poly') {
      gfx.fillPoints(at(m.pts), true);
      if (m.hole) gfx.fillStyle(PORTRAIT_BACK, 1).fillPoints(at(m.hole), true);
    }
    else for (const run of m.runs) gfx.strokePoints(at(run), false);
  }

  /** Portrait frame, the active monster's picture and a small picture per benched teammate (dimmed with a cross when knocked out). */
  drawPortrait(gfx: Phaser.GameObjects.Graphics, team: number, c: HudCharacter, bench: readonly HudCharacter[]): void {
    const x = portraitX(team);
    const back = this.back();
    back?.fillStyle(PORTRAIT_BACK, 0.78);
    back?.fillRoundedRect(x - 3, PORTRAIT_Y - 3, PORTRAIT + 6, PORTRAIT + 6, 6);
    this.placePortrait(this.images[team], c, x, PORTRAIT_Y, PORTRAIT, team === 1);
    gfx.lineStyle(2, this.flags.highContrast ? 0xffffff : ringTint(c.element), RING_ALPHA);
    gfx.strokeRoundedRect(x - 3, PORTRAIT_Y - 3, PORTRAIT + 6, PORTRAIT + 6, 6);
    this.drawMark(gfx, c.element, x + 10, PORTRAIT_Y + 10, 8);
    // Benched teammates: their picture sits in the slot just left of their own bar.
    for (let i = 0; i < 4; i++) {
      const b = bench[i];
      const im = this.images[TEAMS.length + team * 4 + i];
      if (!b) {
        im?.setVisible(false);
        continue;
      }
      const { x: bx, y: by, size: s } = benchPortraitRect(team, i);
      back?.fillStyle(PORTRAIT_BACK, 0.78);
      back?.fillRoundedRect(bx - 2, by - 2, s + 4, s + 4, 4);
      this.placePortrait(im, b, bx, by, s, team === 1);
      im?.setAlpha(b.dead ? 0.35 : 1);
      gfx.lineStyle(2, b.dead ? 0x777777 : this.flags.highContrast ? ELEMENT_COLORS[b.element] : ringTint(b.element), RING_ALPHA);
      gfx.strokeRoundedRect(bx - 2, by - 2, s + 4, s + 4, 4);
      this.drawMark(gfx, b.element, bx + 6, by + s - 6, 5);
      this.drawMarkers(gfx, team, i, { x: bx, y: by, size: s });
      if (b.dead) {
        gfx.lineStyle(2, 0xff5a4a, 1);
        gfx.lineBetween(bx + 3, by + 3, bx + s - 3, by + s - 3);
        gfx.lineBetween(bx + 3, by + s - 3, bx + s - 3, by + 3);
      }
    }
  }

  /** Put a character's picture (the first frame of its sprite sheet) in a pooled image, or hide the image when it has none. */
  private placePortrait(im: Phaser.GameObjects.Image | undefined, c: HudCharacter, x: number, y: number, size: number, flip: boolean): void {
    const scene = this.scene;
    const found = lookup(c.sprite);
    if (im && found && scene.textures.exists(found.key)) {
      const tex = scene.textures.get(found.key);
      const [fx = 0, fy = 0, fw = 80, fh = 80] = found.entry.coords;
      if (!tex.has(PORTRAIT_FRAME)) tex.add(PORTRAIT_FRAME, 0, fx, fy, fw, fh);
      // Grim grade (fx/hero-grade.ts): the portrait is drawn from the graded copy, which needs the portrait frame too.
      const shown = gradedHeroTexture(scene, found.key);
      if (shown !== found.key) {
        const gtex = scene.textures.get(shown);
        if (!gtex.has(PORTRAIT_FRAME)) gtex.add(PORTRAIT_FRAME, 0, fx, fy, fw, fh);
      }
      if (im.texture.key !== shown || im.frame.name !== PORTRAIT_FRAME) im.setTexture(shown, PORTRAIT_FRAME);
      const fit = fitPortrait(fw, fh, x, y, size);
      im.setPosition(fit.x, fit.y).setDisplaySize(fit.w, fit.h).setFlipX(flip).setAlpha(1).setVisible(true);
    } else im?.setVisible(false);
  }
}
