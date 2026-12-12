import type Phaser from 'phaser';
import { ASH_MAW_ENABLED, BLOAT_SLIME_ENABLED, BRINE_LEECH_ENABLED, CHIME_OWNER, DEVIL_OWNER, DUST_DEVIL_ENABLED, EMBER_FLUTTER_ENABLED, FLUTTER_OWNER, GRAVE_TUSKS_ENABLED, LAVA_CRACK_ENABLED, LAVA_OWNER, LEECH_OWNER, MAW_OWNER, RESONANCE_CHIME_ENABLED, RIME_URCHIN_ENABLED, SLIME_OWNER, TRAP_BOX_PX, TUSK_OWNER, TrapKind, URCHIN_OWNER } from '@core/index';
import { paintRimeUrchinTrap } from './rime-urchin-paint';
import { paintResonanceChimeTrap } from './resonance-chime-paint';
import { paintDustDevilTrap } from './dust-devil-paint';
import { paintStoneHuskTrap } from './stone-husk-paint';
import { paintGraveTusksTrap } from './grave-tusks-paint';
import { paintBloatSlimeTrap } from './bloat-slime-paint';
import { paintGnarlrootTrap } from './gnarlroot-paint';
import { paintAshMawTrap } from './ash-maw-paint';
import { paintBrineLeechTrap } from './brine-leech-paint';
import { paintMagmaVentTrap } from './magma-vent-paint';
import { hash01, mute } from './grim-fx';
import { TAU } from './tau';
import type { TrapPhase } from './trap-fx';
import { trapContrast } from './trap-contrast';

/**
 * Per-kind trap painters (view only). Every trap is a flat ground decal in the floor's perspective (an ellipse, 0.6 tall): a dark
 * scorch/stain, a rune ring of 12 segments and a kind glyph, plus a few small animated accents (flame tongues, ripples, tusks,
 * grit). Two Graphics: `under` (normal blend) and `glow` (additive, element-coloured). Grim and desaturated through `mute`, no
 * white, no bold outline. Phases: arming lights the ring segment by segment and grows the glyph (`phase.arm`); armed is a full
 * pulsing ring; the last ticks of life quicken everything (`phase.urgency`). Reduced motion arrives as a frozen `phase.t`.
 */
type Gfx = Phaser.GameObjects.Graphics;

const HALF = TRAP_BOX_PX / 2;
/** Ground perspective: decals are ellipses this much flatter than they are wide. */
const FLAT = 0.6;
export const SPIKE_RING_SEGMENTS = 12;
/** Decal radius (px, horizontal). */
export const TRAP_DECAL_R = 31;
const R = TRAP_DECAL_R;
/** Ember Moth size factor over the first version (wing span was about 36 px, now about 85 px when armed). */
export const MOTH_SCALE = 2.3;
/** Mute levels: the tones stay close to the element but ashy. */
const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/** An irregular closed blob, as a flat point list around (cx, cy). */
function blob(cx: number, cy: number, rx: number, ry: number, salt: number, wobble: number, t: number): number[] {
  const pts: number[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const r = 1 + (hash01(i, salt) - 0.5) * 0.34 + Math.sin(t * 1.4 + i * 1.7) * wobble;
    pts.push(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r);
  }
  return pts;
}

function poly(g: Gfx, pts: readonly number[], fill: number, alpha: number): void {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) out.push({ x: pts[i] ?? 0, y: pts[i + 1] ?? 0 });
  g.fillStyle(fill, alpha).fillPoints(out as Phaser.Math.Vector2[], true);
}

/** Points along an ellipse arc. */
function arcPts(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): Phaser.Math.Vector2[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts as Phaser.Math.Vector2[];
}

/**
 * The shared ground decal: soft shadow, dark stain, a dim inlay ring (always there, so the spot reads before it works) and the
 * 12 rune segments that light one by one while arming, then pulse together once armed. `spin` turns the segments slowly.
 */
function runeRing(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, col: number, spin: number, kind: number): void {
  const ry = R * FLAT;
  const c = trapContrast(kind);
  const lit = p.arm >= 1 ? SPIKE_RING_SEGMENTS : Math.floor(p.arm * SPIKE_RING_SEGMENTS);
  const pulse = 0.65 + 0.35 * Math.sin(p.t * (3 + p.urgency * 12));
  under.fillStyle(0x000000, c.shadowAlpha * a).fillEllipse(cx, cy + 2, R * 2.2, ry * 2.3);
  under.fillStyle(0x0c0907, c.stainAlpha * a).fillEllipse(cx, cy, R * 2, ry * 2);
  under.lineStyle(c.outlineWidth, c.outlineColor, c.outlineAlpha * a).strokeEllipse(cx, cy, R * 2.1, ry * 2.1);
  under.lineStyle(2, tone(col, 0.35, 0.3), 0.7 * a).strokePoints(arcPts(cx, cy, R, ry, 0, TAU, 28), true);
  under.lineStyle(1, tone(col, 0.3, 0.22), 0.6 * a).strokePoints(arcPts(cx, cy, R * 0.62, ry * 0.62, 0, TAU, 20), true);
  const seg = TAU / SPIKE_RING_SEGMENTS;
  for (let i = 0; i < SPIKE_RING_SEGMENTS; i++) {
    const a0 = spin + i * seg + seg * 0.12;
    const pts = arcPts(cx, cy, R, ry, a0, a0 + seg * 0.62, 4);
    if (i >= lit) {
      under.lineStyle(2, tone(col, 0.3, 0.4), 0.55 * a).strokePoints(pts, false);
      continue;
    }
    const k = (p.arm >= 1 ? pulse : 1) * a;
    glow.lineStyle(7, tone(col, 0.8, 1), 0.08 * k).strokePoints(pts, false);
    glow.lineStyle(2.2, tone(col, 0.7, 1.1), 0.7 * k).strokePoints(pts, false);
  }
  if (p.arm >= 1) glow.fillStyle(tone(col, 0.7, 1), 0.07 * pulse * a).fillEllipse(cx, cy, R * 1.9, ry * 1.9);
}

/** A flame tongue (additive triangle pair) rising from (x, y). */
function tongue(glow: Gfx, x: number, y: number, h: number, w: number, col: number, alpha: number): void {
  glow.fillStyle(col, alpha * 0.45).fillTriangle(x - w, y, x + w, y, x, y - h);
  glow.fillStyle(tone(0xffc060, 0.6, 1.1), alpha * 0.55).fillTriangle(x - w * 0.45, y, x + w * 0.45, y, x, y - h * 0.6);
}

/** Fire Bomb (flame vent): a scorched ring, glowing cracks and tongues that grow while arming and lick when armed. */
function paintFireBomb(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number): void {
  const hot = tone(base, 0.85, 1.05);
  runeRing(under, glow, cx, cy, p, a, base, p.t * 0.25, TrapKind.fireBomb);
  poly(under, blob(cx, cy, 14, 9, 3, 0.015, p.t), tone(0x1c100b, 0.5, 0.8), 0.85 * a);
  const heat = (0.2 + 0.8 * p.arm) * (0.6 + 0.4 * Math.sin(p.t * (4 + p.urgency * 14))) * a;
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * TAU + hash01(i, 71) * 0.5;
    const r0 = 4 + hash01(i, 72) * 3;
    const r1 = (10 + hash01(i, 73) * 11) * (0.3 + 0.7 * p.arm);
    const mid = ang + (hash01(i, 74) - 0.5) * 0.6;
    glow
      .lineStyle(1.6, hot, 0.65 * heat)
      .lineBetween(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * FLAT, cx + Math.cos(mid) * (r0 + r1), cy + Math.sin(mid) * (r0 + r1) * FLAT);
  }
  glow.fillStyle(hot, 0.16 * heat).fillEllipse(cx, cy, 24, 14);
  for (let i = 0; i < 3; i++) {
    const flick = 0.7 + 0.3 * Math.sin(p.t * (7 + i * 2 + p.urgency * 10) + i * 2);
    const h = (6 + (i === 1 ? 9 : 5)) * (0.25 + 0.75 * p.arm) * flick;
    tongue(glow, cx + (i - 1) * 6, cy + 1, h, i === 1 ? 3.4 : 2.6, hot, a);
  }
  for (let i = 0; i < 6; i++) {
    const life = (p.t * (0.5 + hash01(i, 80) * 0.5) + hash01(i, 81)) % 1;
    glow.fillStyle(hot, Math.sin(life * Math.PI) * 0.6 * a * p.arm).fillCircle(cx + (hash01(i, 82) - 0.5) * 22 + Math.sin(p.t * 2 + i) * 2, cy - 6 - life * 26, 1.1);
  }
}

/** Puddle (ice and water patch): a dark mere with a frosted rim, ripples spreading and the odd bubble. */
function paintPuddle(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number): void {
  const k = 0.5 + 0.5 * p.arm;
  runeRing(under, glow, cx, cy, p, a, base, -p.t * 0.2, TrapKind.puddle);
  poly(under, blob(cx, cy, 21 * k, 12.5 * k, 12, 0.03, p.t * 0.8), tone(base, 0.5, 0.42), 0.85 * a);
  poly(under, blob(cx + 2, cy + 1, 13 * k, 7.5 * k, 13, 0.04, p.t * 0.6), tone(base, 0.4, 0.26), 0.85 * a);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU + hash01(i, 14) * 0.4;
    const x = cx + Math.cos(ang) * 22 * k;
    const y = cy + Math.sin(ang) * 13 * k;
    const h = (3 + hash01(i, 15) * 4) * p.arm;
    under.fillStyle(tone(0xcfe8f2, 0.4, 0.8), 0.8 * a).fillTriangle(x - 1.4, y, x + 1.4, y, x + (hash01(i, 16) - 0.5) * 2, y - h);
  }
  for (let i = 0; i < 3; i++) {
    const ph = (p.t * 0.4 * (1 + p.urgency) + i / 3) % 1;
    glow.lineStyle(1.3, tone(base, 0.7, 1.1), (1 - ph) * 0.6 * a * p.arm).strokeEllipse(cx, cy, 36 * ph * k + 4, 22 * ph * k + 3);
  }
  for (let i = 0; i < 3; i++) {
    const life = (p.t * 0.4 + hash01(i, 90)) % 1;
    glow
      .lineStyle(1, tone(base, 0.6, 1.2), Math.sin(life * Math.PI) * 0.6 * a * p.arm)
      .strokeCircle(cx + (hash01(i, 91) - 0.5) * 24, cy + (hash01(i, 92) - 0.5) * 10 - life * 4, 1.5 + hash01(i, 93) * 1.5);
  }
}

/** Spike (thorn burst): a cracked ring of earth with bone tusks heaving up round it; they stand and jitter as the end nears. */
function paintSpike(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number): void {
  runeRing(under, glow, cx, cy, p, a, base, p.t * 0.15, TrapKind.spike);
  for (let i = 0; i < 8; i++) {
    const ang = hash01(i, 22) * TAU;
    const rr = 5 + hash01(i, 23) * 18;
    const x = cx + Math.cos(ang) * rr;
    const y = cy + Math.sin(ang) * rr * FLAT;
    under.lineStyle(1, 0x080604, 0.7 * a).lineBetween(x, y, x + (hash01(i, 24) - 0.5) * 12, y + (hash01(i, 25) - 0.5) * 6);
  }
  const bone = tone(0xd8d0b8, 0.35, 0.8);
  const dark = tone(0xd8d0b8, 0.3, 0.4);
  const count = 9;
  // Back to front so the near tusks overlap the far ones.
  const order = Array.from({ length: count }, (_, i) => i).sort((m, n) => Math.sin((m / count) * TAU + 0.3) - Math.sin((n / count) * TAU + 0.3));
  for (const i of order) {
    const ang = (i / count) * TAU + 0.3;
    const ring = i % 3 === 2 ? 0.3 : 0.72;
    const bx = cx + Math.cos(ang) * R * ring;
    const by = cy + Math.sin(ang) * R * ring * FLAT + 2;
    const h = (9 + hash01(i, 32) * 8) * (0.1 + 0.9 * p.arm);
    const w = 2.6 + hash01(i, 33) * 1.2;
    const shake = p.urgency * Math.sin(p.t * 40 + i * 2) * 0.9;
    under.fillStyle(0x000000, 0.35 * a).fillEllipse(bx + 1, by + 1, w * 2.4, w);
    poly(under, [bx - w + shake, by, bx + w + shake, by, bx + shake * 1.6, by - h], dark, 0.95 * a);
    poly(under, [bx - w * 0.2 + shake, by, bx + w + shake, by, bx + shake * 1.6, by - h], bone, 0.9 * a);
  }
  if (p.arm < 1) glow.fillStyle(tone(base, 0.6, 1), 0.1 * a).fillEllipse(cx, cy, 44, 26);
}

/** Gust (air glyph): a pale ring whose three arms spiral round a hollow eye, grit flecks on the wind. */
function paintGust(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number): void {
  runeRing(under, glow, cx, cy, p, a, base, p.t * (0.4 + p.urgency), TrapKind.gust);
  const k = 0.45 + 0.55 * p.arm;
  const spin = p.t * (1.6 + p.urgency * 3);
  for (let arm = 0; arm < 3; arm++) {
    const pts: { x: number; y: number }[] = [];
    for (let s = 0; s <= 16; s++) {
      const f = s / 16;
      const ang = spin + arm * (TAU / 3) + f * 3.4;
      pts.push({ x: cx + Math.cos(ang) * (3 + f * 19) * k, y: cy + Math.sin(ang) * (3 + f * 19) * k * FLAT });
    }
    glow.lineStyle(4.5, tone(base, 0.6, 1), 0.08 * a).strokePoints(pts as Phaser.Math.Vector2[], false);
    glow.lineStyle(1.4, tone(base, 0.55, 1.1), 0.65 * a * (0.4 + 0.6 * p.arm)).strokePoints(pts as Phaser.Math.Vector2[], false);
  }
  for (let i = 0; i < 10; i++) {
    const ang = -spin * 0.7 + hash01(i, 50) * TAU;
    const rr = (7 + hash01(i, 51) * 17) * k;
    under.fillStyle(tone(0xb8a890, 0.3, 0.8), 0.7 * a * p.arm).fillRect(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * FLAT - 3 * hash01(i, 52), 2, 1.5);
  }
}

/** Points of an ellipse (closed outline, 14 segments). */
function ellipsePts(cx: number, cy: number, rx: number, ry: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < 14; i++) pts.push({ x: cx + Math.cos((i / 14) * TAU) * rx, y: cy + Math.sin((i / 14) * TAU) * ry });
  return pts;
}

const flat = (pts: readonly { x: number; y: number }[]): number[] => pts.flatMap((q) => [q.x, q.y]);

/** One Ember Moth wing as two rounded lobes: a larger upper lobe (raised by the flap `lift`) and a smaller lower lobe. */
export function mothWingLobes(cx: number, my: number, k: number, lift: number, side: number): { upper: { x: number; y: number }[]; lower: { x: number; y: number }[] } {
  return {
    upper: ellipsePts(cx + side * 13 * k, my - 10 * k * lift, 14 * k, 17 * k * lift),
    lower: ellipsePts(cx + side * 9 * k, my + 10 * k, 8 * k, 9 * k),
  };
}

/**
 * Ember Moth (fire minion): a faint scorch under a hovering moth. Two wings of two lobes each flap (angle from `phase.t`, faster as urgency
 * rises, folded small while arming), a glowing core pulses between them and an ember trail drifts down behind. A frozen
 * `phase.t` (reduced motion) therefore gives one static pose.
 */
function paintEmberMoth(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number): void {
  const hot = tone(base, 0.85, 1.05);
  const k = (0.45 + 0.55 * p.arm) * MOTH_SCALE;
  const flap = Math.sin(p.t * (9 + p.urgency * 14));
  const hover = Math.sin(p.t * 2.4) * 5;
  const my = cy - 18 + hover;
  under.fillStyle(0x000000, 0.5 * a).fillEllipse(cx, my, 60 * k, 30 * k);
  under.fillStyle(0x000000, 0.4 * a).fillEllipse(cx, cy + 2, 26 * k, 8 * k);
  under.fillStyle(0x0c0907, 0.6 * a).fillEllipse(cx, cy, 34 * k, 12 * k);
  for (let i = 0; i < 6; i++) {
    const life = (p.t * 0.6 + i / 6) % 1;
    glow.fillStyle(hot, (1 - life) * 0.75 * a).fillCircle(cx + Math.sin(p.t * 3 + i * 2) * 5, my + 6 + life * 34, (1.8 * (1 - life) + 0.5) * 1.6);
  }
  const lift = 0.7 + 0.3 * flap;
  const rim = 0xffd890;
  glow.fillStyle(hot, 0.16 * a).fillEllipse(cx, my, 70 * k, 46 * k);
  glow.fillStyle(hot, 0.14 * a).fillEllipse(cx, my, 44 * k, 30 * k);
  for (const side of [-1, 1]) {
    const { upper, lower } = mothWingLobes(cx, my, k, lift, side);
    // Stacked fills stand in for a gradient: dark ember at the edge, orange mid, bright core near the body.
    poly(under, flat(lower), tone(base, 0.35, 0.4), 0.95 * a);
    poly(under, flat(upper), tone(base, 0.35, 0.4), 0.95 * a);
    poly(under, flat(mothWingLobes(cx, my, k * 0.78, lift, side).upper), tone(0xe07018, 0.7, 0.8), 0.9 * a);
    poly(under, flat(mothWingLobes(cx, my, k * 0.78, lift, side).lower), tone(0xe07018, 0.7, 0.8), 0.9 * a);
    poly(under, flat(mothWingLobes(cx, my, k * 0.5, lift, side).upper), tone(0xffa030, 0.8, 1), 0.85 * a);
    glow.fillStyle(hot, 0.25 * a).fillPoints(upper as Phaser.Math.Vector2[], true);
    glow.lineStyle(3, rim, 0.9 * a).strokePoints(upper as Phaser.Math.Vector2[], true);
    glow.lineStyle(2.4, rim, 0.85 * a).strokePoints(lower as Phaser.Math.Vector2[], true);
  }
  // Body and antennae last, so they sit on top of the wings.
  under.fillStyle(0x0c0907, 0.97 * a).fillEllipse(cx, my + 1 * k, 7 * k, 22 * k);
  under.fillStyle(0x0c0907, 0.97 * a).fillEllipse(cx, my - 10 * k, 5 * k, 5 * k);
  for (const side of [-1, 1]) {
    const ant: { x: number; y: number }[] = [];
    for (let i = 0; i <= 6; i++) {
      const f = i / 6;
      ant.push({ x: cx + side * (2 + 12 * f) * k, y: my - 12 * k - 14 * k * Math.sin(f * 1.5) + 4 * k * f * f });
    }
    glow.lineStyle(3, rim, 0.9 * a).strokePoints(ant as Phaser.Math.Vector2[], false);
  }
  const pulse = 0.7 + 0.3 * Math.sin(p.t * (5 + p.urgency * 10));
  glow.fillStyle(hot, 0.2 * pulse * a).fillCircle(cx, my, 9 * k);
  glow.fillStyle(tone(0xffc060, 0.6, 1.1), 0.9 * pulse * a).fillCircle(cx, my, 3 * k);
}

export type TrapPainter = (under: Gfx, glow: Gfx, cx: number, cy: number, phase: TrapPhase, alpha: number, base: number) => void;

/**
 * View-side flags for painters whose sim constants (STONE_SHELL_ENABLED / SHELL_OWNER, GNARLROOT_ENABLED / GNARL_OWNER in
 * src/core/data/arcade-traps.ts) are not exported from `@core/index` yet. Off, so nothing changes; once core exports them, key on those.
 */
export const STONE_HUSK_VIEW_ENABLED = false;
export const GNARLROOT_VIEW_ENABLED = false;
const HUSK_OWNER = 'rokcore';
const GNARL_VIEW_OWNER = 'treenoc';
export { HUSK_OWNER, GNARL_VIEW_OWNER };

/** Painter per `TrapKind` (index 0 unused). */
export const TRAP_PAINTERS: readonly (TrapPainter | undefined)[] = [undefined, paintFireBomb, paintPuddle, paintSpike, paintGust, paintEmberMoth];

/** Draws one trap of `kind` with its top-left at (x, y); false when the kind has no painter. */
export function paintTrap(under: Gfx, glow: Gfx, kind: number, x: number, y: number, phase: TrapPhase, alpha: number, base: number, leech: boolean = BRINE_LEECH_ENABLED, owner = '', latched = false, lava: boolean = LAVA_CRACK_ENABLED, maw: boolean = ASH_MAW_ENABLED, urchin: boolean = RIME_URCHIN_ENABLED, chime: boolean = RESONANCE_CHIME_ENABLED, ringIn = -1, devil: boolean = DUST_DEVIL_ENABLED, husk: boolean = STONE_HUSK_VIEW_ENABLED, tusks: boolean = GRAVE_TUSKS_ENABLED, slime: boolean = BLOAT_SLIME_ENABLED, gnarl: boolean = GNARLROOT_VIEW_ENABLED, flutter: boolean = EMBER_FLUTTER_ENABLED): boolean {
  // Dark flag (EMBER_FLUTTER_ENABLED): only a Fire Bomb planted by FLUTTER_OWNER (Fiara) is the fluttering Ember Moth; any other owner's Fire Bomb stays a Fire Bomb.
  if (flutter && kind === TrapKind.fireBomb && owner === FLUTTER_OWNER) {
    paintEmberMoth(under, glow, x + HALF, y + HALF, phase, alpha, base);
    return true;
  }
  // Dark flag (DUST_DEVIL_ENABLED): only a Gust planted by DEVIL_OWNER (Cyclonius) is the Dust Devil; `latched` then means a shove firing (trigger pose).
  if (devil && kind === TrapKind.gust && owner === DEVIL_OWNER) {
    paintDustDevilTrap(under, glow, x + HALF, y + HALF, phase, alpha, base, latched);
    return true;
  }
  // Dark flag (RESONANCE_CHIME_ENABLED): only a Gust planted by CHIME_OWNER (Echo) is the Resonance Chime; `latched` then means the second
  // ring firing, `ringIn` (RenderArcade.trapRing, ticks to ring 2, else -1) the stage 2 ripple pose.
  if (chime && kind === TrapKind.gust && owner === CHIME_OWNER) {
    paintResonanceChimeTrap(under, glow, x + HALF, y + HALF, phase, alpha, base, latched, ringIn);
    return true;
  }
  // Dark flag (RIME_URCHIN_ENABLED): only a Spike planted by URCHIN_OWNER (Morblass) is the Rime Urchin; `latched` then means the burst pose.
  if (urchin && kind === TrapKind.spike && owner === URCHIN_OWNER) {
    paintRimeUrchinTrap(under, glow, x + HALF, y + HALF, phase, alpha, base, latched);
    return true;
  }
  // Dark flag (ASH_MAW_ENABLED): only a Spike planted by MAW_OWNER (Sindarosa) is the Ash Maw; `latched` then means the bite pose.
  if (maw && kind === TrapKind.spike && owner === MAW_OWNER) {
    paintAshMawTrap(under, glow, x + HALF, y + HALF, phase, alpha, base, latched);
    return true;
  }
  // Dark flag (LAVA_CRACK_ENABLED): only a Fire Bomb planted by LAVA_OWNER (Lavax) is the Magma Vent; `latched` then means the lava pool stage.
  if (lava && kind === TrapKind.fireBomb && owner === LAVA_OWNER) {
    paintMagmaVentTrap(under, glow, x + HALF, y + HALF, phase, alpha, base, latched);
    return true;
  }
  // Dark flag (STONE_HUSK_VIEW_ENABLED): only a Spike planted by SHELL_OWNER (Rokcore) is the Stone Husk; `latched` then means a shot hit it (flinch).
  if (husk && kind === TrapKind.spike && owner === HUSK_OWNER) {
    paintStoneHuskTrap(under, glow, x + HALF, y + HALF, phase, alpha, base, latched);
    return true;
  }
  // Dark flag (GRAVE_TUSKS_ENABLED): only a Spike planted by TUSK_OWNER (Pax) is the Grave Tusks.
  if (tusks && kind === TrapKind.spike && owner === TUSK_OWNER) {
    paintGraveTusksTrap(under, glow, x + HALF, y + HALF, phase, alpha, base);
    return true;
  }
  // Dark flag (GNARLROOT_VIEW_ENABLED): only a Spike planted by GNARL_OWNER (Treenoc) is the Gnarlroot; `latched` then means the lash pose.
  if (gnarl && kind === TrapKind.spike && owner === GNARL_VIEW_OWNER) {
    paintGnarlrootTrap(under, glow, x + HALF, y + HALF, phase, alpha, base, latched);
    return true;
  }
  // Dark flag (BLOAT_SLIME_ENABLED): only a Puddle planted by SLIME_OWNER (Ishimi) is the Bloat Slime.
  if (slime && kind === TrapKind.puddle && owner === SLIME_OWNER) {
    paintBloatSlimeTrap(under, glow, x + HALF, y + HALF, phase, alpha, base);
    return true;
  }
  // Dark flag (BRINE_LEECH_ENABLED): only a Puddle planted by LEECH_OWNER (Curomo) is the Brine Leech; any other owner's Puddle stays a Puddle.
  const isLeech = leech && kind === TrapKind.puddle && owner === LEECH_OWNER;
  const fn = isLeech ? paintBrineLeechTrap : TRAP_PAINTERS[kind];
  if (!fn || kind === TrapKind.none) return false;
  if (isLeech) paintBrineLeechTrap(under, glow, x + HALF, y + HALF, phase, alpha, base, latched);
  else fn(under, glow, x + HALF, y + HALF, phase, alpha, base);
  return true;
}
