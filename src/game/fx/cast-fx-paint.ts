import type Phaser from 'phaser';
import { mute, paintEmbers, softFill, toPts } from './grim-fx';
import { GORE_COLOR, GORE_TICKS, HIDE_COLOR, HIDE_TICKS, forgeGore, moltenHide } from './brazgor-fx';
import { BITE_COLOR, BITE_TICKS, SPRAY_COLOR, SPRAY_TICKS, cinderSpray, emberBite } from './kindrel-fx';
import { HURL_HIT_TICKS, ROLL_HIT_TICKS, hurlImpact, paintRockHit, rollImpact } from './quarrak-hit-fx';
import { HURL_TICKS, ROLL_TICKS, boulderRoll, hurlRock, paintRock } from './quarrak-fx';
import { BREATH_COLOR, BREATH_TICKS, COIL_COLOR, COIL_TICKS, scorchBreath, wyrmCoil, type Box } from './ouroth-fx';
import { SKITTER_COLOR, SKITTER_TICKS, skitterHop } from './zephra-fx';
import { MEND_COLOR, MEND_TICKS, SPORE_COLOR, SPORE_DARK, SPORE_TICKS, myceliumMend, sporeBurst } from './umbrel-fx';
import { SPECK_RIM, SPORE_VIEW_TICKS, sporeProcedural, sporeSpecks } from './spore-specks';
import { LURE_COLOR, LURE_CORE, LURE_TICKS, lureOrb } from './glimmaw-fx';
import { BELL_TICKS, MOTE_TICKS, PULL_TICKS, abyssalPull, bellPulse, paintBell, paintMote, paintPull, staticMote } from './hyalia-zephra-abyssor-fx';
import { CRIMSON_TICKS, crimsonFan, paintCrimsonFan } from './crimson-fire-cue';
import { CHAOS_TICKS, chaosGather, paintChaosGather } from './chaos-orb-cue';
import { boulderPath, paintBoulderPath } from './boulder-path-fx';
import type { CastFxKind } from './cast-fx-table';

/**
 * The per-ability cast fx painters of the aura view (split out of ability-aura-view.ts, no behaviour change). Each one draws
 * a live fx at its age and says whether it stays: false once its pose is gone or its ticks are spent; undefined for a
 * box-bound fx that has no box (the caller then draws the default spray, as the old if-chain fell through).
 */

type Gfx = Phaser.GameObjects.Graphics;
/** A live cast fx (kind, spot, facing, age-0 tick, melee box for the box-bound ones). */
export interface CastFx { kind: CastFxKind; x: number; y: number; dir: number; born: number; box?: Box }
type Painter = (f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx) => boolean | undefined;

function castHurlhit(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const h = f.kind === 'hurlhit' ? hurlImpact(f.x, f.y, f.dir, age, reduced) : rollImpact(f.x, f.y, f.dir, age, reduced);
  if (!h) return false;
  paintRockHit(gfx, glow, h);
  return age <= (f.kind === 'hurlhit' ? HURL_HIT_TICKS : ROLL_HIT_TICKS);
}

function castRollpath(f: CastFx, age: number, reduced: boolean, gfx: Gfx): boolean | undefined {
  const m = boulderPath(f.x, f.y, f.dir, age, reduced);
  if (!m) return false;
  paintBoulderPath(gfx, m);
  return true;
}

function castBite(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const b = emberBite(f.x, f.y, f.dir, age, reduced);
  if (!b) return false;
  for (const arc of b.arcs) {
    const pts = toPts(arc);
    gfx.lineStyle(9, 0x000000, 0.24 * b.alpha).strokePoints(pts, false);
    gfx.lineStyle(5, BITE_COLOR, 0.9 * b.alpha).strokePoints(pts, false);
    gfx.lineStyle(1.5, 0xffc060, 0.8 * b.alpha).strokePoints(pts, false);
    glow.lineStyle(12, BITE_COLOR, 0.16 * b.alpha).strokePoints(pts, false);
  }
  paintEmbers(glow, b.sparks.map((sp) => ({ x: sp.x, y: sp.y, r: sp.r, a: b.alpha })), BITE_COLOR, 0.9);
  return age <= BITE_TICKS;
}

function castHurl(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const r = f.kind === 'hurl' ? hurlRock(f.x, f.y, f.dir, age, reduced) : boulderRoll(f.x, f.y, f.dir, age, reduced);
  if (!r) return false;
  paintRock(gfx, glow, r);
  return age <= (f.kind === 'hurl' ? HURL_TICKS : ROLL_TICKS);
}

function castCoil(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  if (!f.box) return undefined;
  const c = wyrmCoil(f.box, f.dir, age, reduced);
  if (!c) return false;
  const frame = toPts(c.box);
  gfx.lineStyle(2, COIL_COLOR, 0.3 * c.alpha).strokePoints(frame, true);
  for (const band of c.bands) {
    const pts = toPts(band);
    gfx.lineStyle(14, 0x000000, 0.26 * c.alpha).strokePoints(pts, false);
    gfx.lineStyle(9, COIL_COLOR, 0.85 * c.alpha).strokePoints(pts, false);
    gfx.lineStyle(2, mute(0xd8b060, 0.5, 1.2), 0.7 * c.alpha).strokePoints(pts, false);
    glow.lineStyle(16, BREATH_COLOR, 0.12 * c.alpha).strokePoints(pts, false);
  }
  paintEmbers(glow, c.sparks.map((sp) => ({ x: sp.x, y: sp.y, r: sp.r, a: c.alpha })), BREATH_COLOR, 0.9);
  return age <= COIL_TICKS;
}

function castBreath(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  if (!f.box) return undefined;
  const b = scorchBreath(f.box, f.dir, age, reduced);
  if (!b) return false;
  gfx.lineStyle(2, BREATH_COLOR, 0.25 * b.alpha).strokePoints(toPts(b.box), true);
  for (const tongue of b.tongues) {
    softFill(gfx, tongue, BREATH_COLOR, 5 * b.alpha);
    gfx.fillStyle(0x000000, 0.14 * b.alpha).fillPoints(toPts(tongue), true);
    gfx.fillStyle(BREATH_COLOR, 0.55 * b.alpha).fillPoints(toPts(tongue), true);
    glow.lineStyle(10, BREATH_COLOR, 0.14 * b.alpha).strokePoints(toPts(tongue), true);
    gfx.lineStyle(1.5, 0xffc060, 0.7 * b.alpha).strokePoints(toPts(tongue), true);
  }
  paintEmbers(glow, b.embers.map((e) => ({ x: e.x, y: e.y, r: e.r, a: b.alpha })), BREATH_COLOR, 0.9);
  return age <= BREATH_TICKS;
}

function castSkitter(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const h = skitterHop(f.x, f.y, f.dir, age, reduced);
  if (!h) return false;
  for (const s of h.streaks) {
    gfx.lineStyle(6, 0x000000, 0.16 * h.alpha).lineBetween(s.x0, s.y0, s.x1, s.y1);
    gfx.lineStyle(2.5, SKITTER_COLOR, 0.7 * h.alpha).lineBetween(s.x0, s.y0, s.x1, s.y1);
    glow.lineStyle(8, SKITTER_COLOR, 0.1 * h.alpha).lineBetween(s.x0, s.y0, s.x1, s.y1);
  }
  gfx.lineStyle(5, 0x000000, 0.16 * h.alpha).strokeCircle(h.puff.x, h.puff.y, h.puff.r);
  gfx.lineStyle(2, SKITTER_COLOR, 0.55 * h.alpha).strokeCircle(h.puff.x, h.puff.y, h.puff.r);
  paintEmbers(glow, h.motes.map((m) => ({ x: m.x, y: m.y, r: m.r, a: h.alpha })), SKITTER_COLOR, 0.9);
  return age <= SKITTER_TICKS;
}

function castSpore(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  if (!sporeProcedural()) {
    const sp = sporeBurst(f.x, f.y, f.dir, age, reduced);
    if (!sp) return false;
    for (const p of sp.puffs) {
      glow.fillStyle(SPORE_COLOR, p.a * 0.35 * sp.alpha).fillCircle(p.x, p.y, p.r * 1.5);
      gfx.fillStyle(SPORE_DARK, p.a * 0.3 * sp.alpha).fillCircle(p.x + 2, p.y + 2, p.r);
      gfx.fillStyle(SPORE_COLOR, p.a * 0.6 * sp.alpha).fillCircle(p.x, p.y, p.r);
    }
    paintEmbers(glow, sp.trail.map((m) => ({ x: m.x, y: m.y, r: m.r, a: m.a * sp.alpha })), SPORE_COLOR, 0.9);
    return age <= SPORE_TICKS;
  }
  // Procedural speck burst (spore-specks.ts): normal-blend hard-edged discs with a dark rim, no glow (additive overlap read cream).
  for (const sp of sporeSpecks(f.x, f.y, f.dir, age, reduced)) {
    gfx.fillStyle(sp.color, sp.a).fillCircle(sp.x, sp.y, sp.r);
    gfx.lineStyle(SPECK_RIM.width, SPECK_RIM.color, sp.a).strokeCircle(sp.x, sp.y, sp.r);
  }
  return age <= SPORE_VIEW_TICKS;
}

function castMend(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const m = myceliumMend(f.x, f.y, age, reduced);
  if (!m) return false;
  gfx.lineStyle(5, 0x000000, 0.16 * m.alpha).strokeEllipse(m.ring.x, m.ring.y, m.ring.r * 2, m.ring.r * 0.7);
  gfx.lineStyle(2, MEND_COLOR, 0.6 * m.alpha).strokeEllipse(m.ring.x, m.ring.y, m.ring.r * 2, m.ring.r * 0.7);
  for (const th of m.threads) {
    const pts = toPts(th);
    gfx.lineStyle(5, 0x000000, 0.18 * m.alpha).strokePoints(pts, false);
    gfx.lineStyle(2.5, MEND_COLOR, 0.8 * m.alpha).strokePoints(pts, false);
    glow.lineStyle(9, SPORE_COLOR, 0.12 * m.alpha).strokePoints(pts, false);
  }
  paintEmbers(glow, m.motes.map((e) => ({ x: e.x, y: e.y, r: e.r, a: e.a * m.alpha })), SPORE_COLOR, 0.9);
  return age <= MEND_TICKS;
}

function castGore(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const g = forgeGore(f.x, f.y, f.dir, age, reduced);
  if (!g) return false;
  const pts = toPts(g.arc);
  gfx.lineStyle(9, 0x000000, 0.22 * g.alpha).strokePoints(pts, false);
  gfx.lineStyle(4.5, GORE_COLOR, 0.8 * g.alpha).strokePoints(pts, false);
  glow.lineStyle(12, GORE_COLOR, 0.12 * g.alpha).strokePoints(pts, false);
  gfx.lineStyle(3, GORE_COLOR, 0.6 * g.alpha).strokeCircle(g.impact.x, g.impact.y, g.impact.r);
  paintEmbers(glow, g.sparks.map((sp) => ({ x: sp.x, y: sp.y, r: sp.r, a: g.alpha })), GORE_COLOR, 0.9);
  return age <= GORE_TICKS;
}

function castBellp(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const b = bellPulse(f.x, f.y, age, reduced);
  if (!b) return false;
  paintBell(gfx, glow, b);
  return age <= BELL_TICKS;
}

function castMote(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const m = staticMote(f.x, f.y, f.dir, age, reduced);
  if (!m) return false;
  paintMote(gfx, glow, m);
  return age <= MOTE_TICKS;
}

function castPull(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const p = abyssalPull(f.x, f.y, f.dir, age, reduced);
  if (!p) return false;
  paintPull(gfx, glow, p);
  return age <= PULL_TICKS;
}

function castChaos(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const c = chaosGather(f.x, f.y, f.dir, age, reduced);
  if (!c) return false;
  paintChaosGather(glow, c);
  return age <= CHAOS_TICKS;
}

function castCrimson(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const c = crimsonFan(f.x, f.y, f.dir, age, reduced);
  if (!c) return false;
  paintCrimsonFan(glow, c);
  return age <= CRIMSON_TICKS;
}

function castLure(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const l = lureOrb(f.x, f.y, f.dir, age, reduced);
  if (!l) return false;
  // Grim deep-sea look: dark smoky stalk, teal swell rings and halo, a gold core in a murky teal bulb, plankton motes.
  const stalk = toPts(l.stalk);
  gfx.lineStyle(6, 0x000000, 0.28 * l.alpha).strokePoints(stalk, false);
  gfx.lineStyle(2.5, 0x1d4a4a, 0.85 * l.alpha).strokePoints(stalk, false);
  for (const r of l.rings) gfx.lineStyle(1.5, LURE_COLOR, 0.35 * r.a * l.alpha).strokeCircle(l.bulb.x, l.bulb.y, r.r);
  glow.fillStyle(LURE_COLOR, 0.14 * l.alpha).fillCircle(l.bulb.x, l.bulb.y, l.bulb.r * 3.2);
  glow.fillStyle(LURE_COLOR, 0.3 * l.alpha).fillCircle(l.bulb.x, l.bulb.y, l.bulb.r * 1.6);
  gfx.fillStyle(0x145c5a, 0.85 * l.alpha).fillCircle(l.bulb.x, l.bulb.y, l.bulb.r);
  glow.fillStyle(LURE_CORE, 0.9 * l.alpha).fillCircle(l.bulb.x, l.bulb.y, l.core);
  paintEmbers(glow, l.motes.map((m) => ({ x: m.x, y: m.y, r: m.r, a: l.alpha })), LURE_COLOR, 0.8);
  return age <= LURE_TICKS;
}

function castSpray(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const sp = cinderSpray(f.x, f.y, age, reduced);
  if (!sp) return false;
  gfx.lineStyle(6, 0x000000, 0.18 * sp.alpha).strokeCircle(sp.ring.x, sp.ring.y, sp.ring.r);
  gfx.lineStyle(2.5, SPRAY_COLOR, 0.6 * sp.alpha).strokeCircle(sp.ring.x, sp.ring.y, sp.ring.r);
  glow.lineStyle(10, SPRAY_COLOR, 0.1 * sp.alpha).strokeCircle(sp.ring.x, sp.ring.y, sp.ring.r);
  paintEmbers(glow, sp.embers.map((e) => ({ x: e.x, y: e.y, r: e.r, a: sp.alpha })), SPRAY_COLOR, 0.9);
  return age <= SPRAY_TICKS;
}

function castHide(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean | undefined {
  const h = moltenHide(f.x, f.y, age, reduced);
  if (!h) return false;
  gfx.lineStyle(5, 0x000000, 0.18 * h.alpha).strokeCircle(h.ring.x, h.ring.y, h.ring.r);
  gfx.lineStyle(2.5, HIDE_COLOR, 0.65 * h.alpha).strokeCircle(h.ring.x, h.ring.y, h.ring.r);
  glow.lineStyle(10, HIDE_COLOR, 0.12 * h.alpha).strokeCircle(h.ring.x, h.ring.y, h.ring.r);
  paintEmbers(glow, h.embers.map((e) => ({ x: e.x, y: e.y, r: e.r, a: h.alpha })), HIDE_COLOR, 0.9);
  return age <= HIDE_TICKS;
}

const PAINTERS: Partial<Record<CastFxKind, Painter>> = {
  hurlhit: castHurlhit,
  rollhit: castHurlhit,
  rollpath: castRollpath,
  bite: castBite,
  hurl: castHurl,
  roll: castHurl,
  coil: castCoil,
  breath: castBreath,
  skitter: castSkitter,
  spore: castSpore,
  mend: castMend,
  gore: castGore,
  bellp: castBellp,
  mote: castMote,
  pull: castPull,
  chaos: castChaos,
  crimson: castCrimson,
  lure: castLure,
  spray: castSpray,
  hide: castHide,
};

/** Paints one cast fx at its age; true while it should stay (not yet aged out). */
export function paintCastFx(f: CastFx, age: number, reduced: boolean, gfx: Gfx, glow: Gfx): boolean {
  return (PAINTERS[f.kind]?.(f, age, reduced, gfx, glow) ?? castSpray(f, age, reduced, gfx, glow)) === true;
}
