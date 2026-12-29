import { SERIF_FONT } from './fx-font';
import type Phaser from 'phaser';
import { LaneWait, centreBusy } from '../hud/banner-lanes';
import { visualBox } from '../views/hero-scale';
import { arcadeBodyScale } from '../views/display-scale';
import { EntityFlag, arcadePlayfield, type RenderCharacter, type RenderView } from '@core/index';
import { embers, glowPair, mute, paintEmbers, softFill, softStroke, toPts } from './grim-fx';
import { popWordStyle } from './pop-word-style';
import { ceilUnderChip, clearOfRectLists, dropUnderRectLists, popCeil, popLaneLift } from './pop-lanes';
import { CALLOUT_RECTS_KEY, CHIP_RECTS_KEY, HUD_AVOID_KEY, NUMBER_POP_GAP, POP_RECTS_KEY, hudFrame, projectToHud, viewOfCamera, type HudRect } from '../hud/arcade-hud';
import { easeToward } from '../hud/avoid-rects';
import { viewHeight, viewWidth } from '../boot/viewport';
import { BREATH_BOX, COIL_BOX, meleeBox, type Box } from './ouroth-fx';
import { CAST_FX, castFollowUps, castShowsPop } from './cast-fx-table';
import { paintCastFx, type CastFx } from './cast-fx-paint';
import { mountStingFx } from './sting-fx';
import { AURAS, LASH_TICKS, SNAG_ROPE_COLOR, SNAG_SPRITE, auraPolys, POP_TICKS, popLook, snagLash } from './ability-aura';

/**
 * Phaser side of the buff auras and the Fire Heal pop (see ability-aura.ts). Lazy chunk mounted by the Arena: one Graphics
 * redrawn on `postupdate` for the auras, plus a Text per live pop. Ages count view ticks from first sight, so they hold while
 * the sim is paused. Fire Heal has no sim event, so a cast is a rise of the action-bar slot's `readyTick`. Removed with the scene.
 */
const DEPTH = 6;
const BENCHED_OR_DEAD = EntityFlag.benched | EntityFlag.dead;

interface AbilityFxProbe {
  readonly auras: readonly { id: number; kind: string; shape: string }[];
  /** Pops with their on-screen top (world `y`/`top`; HUD px `hudTop`, `hudX0`..`hudX1`) and the HUD y they must stay below (`ceil`). */
  readonly pops: readonly { id: number; word: string; x: number; y: number; top: number; hudTop: number; hudX0: number; hudX1: number; ceil: number }[];
  /** Snag cast lashes live on the last frame (team, view ticks since the cast). */
  readonly lashes: readonly { team: number; age: number }[];
  /** Live per-ability cast fx (rake, hurl, hoof crash, lure orb, ...) not yet aged out: 0 once they have cleared. */
  readonly castFx: number;
}

type Gfx = Phaser.GameObjects.Graphics;
const states = new WeakMap<Phaser.Scene, () => AbilityFxProbe>();

/** What was drawn on the last frame (test probe), or undefined before the view mounts or after teardown. */
export function abilityFxState(arena: Phaser.Scene): AbilityFxProbe | undefined {
  return states.get(arena)?.();
}

interface Pop {
  readonly id: number;
  readonly word: string;
  /** The team whose fighter it follows (the pop rides the fighter's head, so it never floats off when they move). */
  readonly team: number;
  x: number;
  y: number;
  /** Lane lift (px): stacked above other live pops near it. */
  lift: number;
  /** Extra lift (px) that clears the white damage pops and call-outs: a ratchet, eased in (`clrShown`) rather than snapped. */
  clr?: number;
  clrShown?: number;
  born: number;
  text?: Phaser.GameObjects.Text;
  /** Waits for the centre lane (banner-lanes.ts) while the super cut-in or a round banner is up. */
  wait: LaneWait;
  seen: number;
}


interface Lash { team: number; x: number; y: number; dir: number; born: number }

/** Everything the aura view keeps between frames. */
interface AuraState {
  g?: Gfx;
  glowG?: Gfx;
  readonly born: Map<string, number>;
  drawn: { id: number; kind: string; shape: string }[];
  pops: Pop[];
  lashes: Lash[];
  kfx: CastFx[];
  lashDrawn: { team: number; age: number }[];
  readonly aim: Map<number, { x: number; y: number; dir: number }>;
  /** Each fighter's sim box (top-left, size), for FX drawn to a melee hitbox. */
  readonly simBox: Map<number, Box>;
  readonly lastReady: Map<number, number>;
  popId: number;
  readonly ceils: Map<number, { hudTop: number; hudX0: number; hudX1: number; ceil: number }>;
  lastRound: number;
}

const camView = { x: 0, y: 0, w: 0, h: 0 };
const toFrame = { x: 0, y: 0, w: 0, h: 0 };
const pt = { x: 0, y: 0 };
type Anchors = Map<number, { x: number; y: number }>;

/** Draws every live buff aura (and its embers) and records each side's head anchor, aim spot and sim box. */
function drawAuras(view: RenderView, st: AuraState, gfx: Gfx, glow: Gfx, now: number, reduced: boolean): Anchors {
  st.drawn = [];
  const seen = new Set<string>();
  const anchor: Anchors = new Map();
  const pair = glowPair(gfx, glow);
  const visit = (c: RenderCharacter): void => {
    if ((c.flags & BENCHED_OR_DEAD) !== 0) return;
    const vb = visualBox(c.x, c.y, c.w, c.h, view.arcade() ? arcadeBodyScale(c.sprite, c.h) : 1, { x: 0, y: 0, w: 0, h: 0 }, view.arcade() ? arcadePlayfield().w : undefined);
    anchor.set(c.team, { x: vb.x + vb.w / 2, y: vb.y });
    st.aim.set(c.team, { x: vb.x + vb.w / 2, y: vb.y + vb.h / 2, dir: c.dir });
    st.simBox.set(c.team, { x: c.x, y: c.y, w: c.w, h: c.h });
    view.forEachStatus(c.id, (status) => {
      const a = AURAS.find((k) => k.status === status.id);
      if (!a) return;
      const key = `${String(c.id)}:${a.kind}`;
      seen.add(key);
      if (!st.born.has(key)) st.born.set(key, now);
      st.drawn.push({ id: c.id, kind: a.kind, shape: a.shape });
      const age = now - (st.born.get(key) ?? now);
      for (const poly of auraPolys(a, vb, age, reduced)) {
        // Grim look (grim-fx.ts): faint layered fill, smoky underlay, soft glow edge: the shape still codes the buff.
        softFill(gfx, poly.pts, poly.color, 4);
        softStroke(pair, toPts(poly.pts), true, poly.color, 2.6, 0.7);
      }
      // Ash and embers rise off the body in the buff's colour (frozen, still visible, under reduced motion).
      paintEmbers(glow, embers(vb.x + vb.w / 2, vb.y + vb.h * 0.7, vb.w * 0.7, age, reduced, 10, c.id), a.color, 0.8);
    });
  };
  view.forEachCharacter(visit);
  for (const k of [...st.born.keys()]) if (!seen.has(k)) st.born.delete(k);
  return anchor;
}

/** Queues a pop that rides `team`'s head (lane-lifted above the live ones). */
function addPop(st: AuraState, word: string, team: number, x: number, y: number, now: number): void {
  st.pops.push({ id: ++st.popId, word, team, x, y, lift: popLaneLift(st.pops, x, y), born: now, wait: new LaneWait(), seen: now });
}

/**
 * A new round starts clean: the last round's SNAG / HEAL pops and lashes never ride under the ROUND / FIGHT! banners, and the
 * cooldown reset that comes with the round is not read as a cast.
 */
function resetOnNewRound(view: RenderView, st: AuraState): void {
  const round = view.arcade()?.round ?? 0;
  if (round === st.lastRound) return;
  if (st.lastRound !== -1) {
    for (const p of st.pops) p.text?.destroy();
    st.pops = [];
    st.lashes = [];
    st.kfx = [];
    st.lastReady.clear();
  }
  st.lastRound = round;
}

/** Fire Heal and Snag casts, read from a rise of the slot's readyTick (they have no sim event). */
function detectHealAndSnag(view: RenderView, st: AuraState, anchor: Anchors, now: number): void {
  for (const team of [0, 1]) {
    const slot = view.actionBar(team)?.abilities.find((s) => s.sprite === 'fireHeal');
    if (!slot) continue;
    const prev = st.lastReady.get(team);
    st.lastReady.set(team, slot.readyTick);
    const at = anchor.get(team);
    if (prev !== undefined && slot.readyTick > prev && at) addPop(st, 'HEAL', team, at.x, at.y - 8, now);
  }
  for (const team of [0, 1]) {
    const slot = view.actionBar(team)?.abilities.find((s) => s.sprite === SNAG_SPRITE);
    if (!slot) continue;
    const key = team + 2;
    const prev = st.lastReady.get(key);
    st.lastReady.set(key, slot.readyTick);
    const at = st.aim.get(team);
    if (prev !== undefined && slot.readyTick > prev && at) {
      st.lashes.push({ team, ...at, born: now });
      addPop(st, 'SNAG', team, at.x, anchor.get(team)?.y ?? at.y - 8, now);
    }
  }
}

/** Per-slot cast fx (cast-fx-table.ts), read from the slot's readyTick like the casts above. */
function detectCastFx(view: RenderView, st: AuraState, anchor: Anchors, now: number): void {
  for (const team of [0, 1]) {
    for (const k of CAST_FX) {
      const slot = view.actionBar(team)?.abilities.find((s) => s.sprite === k.sprite);
      if (!slot) continue;
      const key = team + k.base * 2;
      const prev = st.lastReady.get(key);
      st.lastReady.set(key, slot.readyTick);
      const at = st.aim.get(team);
      if (prev === undefined || slot.readyTick <= prev || !at) continue;
      const me = st.simBox.get(team);
      const size = k.kind === 'coil' ? COIL_BOX : BREATH_BOX;
      const box = me && (k.kind === 'coil' || k.kind === 'breath') ? meleeBox(at.dir, me.x, me.y, me.w, me.h, size.w, size.h) : undefined;
      st.kfx.push({ kind: k.kind, ...at, born: now, box });
      // Quarrak's rock bursts where its flight ends: born in the future, drawn from then (age < 0 holds below).
      for (const f of castFollowUps(k.kind)) st.kfx.push({ kind: f.kind, ...at, born: now + f.delay });
      if (castShowsPop(k.kind)) addPop(st, k.word, team, at.x, anchor.get(team)?.y ?? at.y - 8, now);
    }
  }
}

/** Draws the Snag lashes and drops the spent ones. */
function drawLashes(st: AuraState, gfx: Gfx, glow: Gfx, now: number, reduced: boolean): void {
  st.lashDrawn = [];
  st.lashes = st.lashes.filter((l) => {
    const age = now - l.born;
    const lash = snagLash(l.x, l.y, l.dir, age, reduced);
    if (!lash) return false;
    st.lashDrawn.push({ team: l.team, age });
    // A frayed, dark rope: smoky underlay, a muted cord, a thin pale fibre line; the knot is a soft ring, not a white circle.
    const rope = toPts(lash.pts);
    gfx.lineStyle(10, 0x000000, 0.22 * lash.alpha).strokePoints(rope, false);
    gfx.lineStyle(5, SNAG_ROPE_COLOR, 0.8 * lash.alpha).strokePoints(rope, false);
    glow.lineStyle(1.5, mute(SNAG_ROPE_COLOR, 0.5, 1.5), 0.35 * lash.alpha).strokePoints(rope, false);
    gfx.lineStyle(7, 0x000000, 0.2 * lash.alpha).strokeCircle(lash.knot.x, lash.knot.y, lash.knot.r);
    gfx.lineStyle(3, SNAG_ROPE_COLOR, 0.7 * lash.alpha).strokeCircle(lash.knot.x, lash.knot.y, lash.knot.r);
    glow.lineStyle(8, SNAG_ROPE_COLOR, 0.08 * lash.alpha).strokeCircle(lash.knot.x, lash.knot.y, lash.knot.r);
    return age <= LASH_TICKS;
  });
}

/** One pop's frame: false once it has aged out (and its text is gone). */
function updatePop(arena: Phaser.Scene, st: AuraState, p: Pop, anchor: Anchors, now: number, reduced: boolean): boolean {
  // A pop that lands under the cut-in or a banner holds its start (hidden) until the centre clears, at most LANE_MAX_WAIT_TICKS.
  const dt = now - p.seen;
  p.seen = now;
  if (!p.text && p.wait.hold(centreBusy(arena.registry), dt)) {
    p.born += dt;
    return true;
  }
  const age = now - p.born;
  if (age > POP_TICKS) {
    st.ceils.delete(p.id);
    p.text?.destroy();
    return false;
  }
  const look = popLook(age, reduced);
  // SNAG is a pale parchment with a thick dark outline (it was a dim tan that read grey over the lava floor, QA r77).
  const style = popWordStyle(p.word);
  p.text ??= arena.add
    .text(p.x, p.y, style.label, { fontFamily: SERIF_FONT, fontSize: '20px', fontStyle: 'bold', color: style.color, stroke: style.stroke, strokeThickness: style.strokeThickness })
    .setOrigin(0.5, 1)
    .setDepth(DEPTH + 1);
  const head = anchor.get(p.team);
  if (head) { p.x = head.x; p.y = head.y - 8; }
  // Stay below the scrim, the status chips and the time-of-day chip (they draw over the Arena): clamp the word's top to their bottom.
  let bottom = p.y - p.lift + look.dy;
  const words = [arena.registry.get(POP_RECTS_KEY) as HudRect[] | undefined, arena.registry.get(CALLOUT_RECTS_KEY) as HudRect[] | undefined];
  {
    const free = clearOfRectLists(p.x, bottom, p.text.displayWidth / 2, p.text.displayHeight, words, NUMBER_POP_GAP);
    p.clr = Math.max(p.clr ?? 0, bottom - free);
    p.clrShown = easeToward(p.clrShown ?? p.clr, p.clr, dt * 20, reduced, 0.5, 35);
    bottom -= p.clrShown;
  }
  const cam = arena.cameras.main;
  const from: HudRect = viewOfCamera(cam, camView);
  const to: HudRect = hudFrame(viewWidth(arena), toFrame, viewHeight(arena));
  const hw = (p.text.displayWidth / from.w) * to.w;
  const hx = projectToHud(p.x, bottom, from, to, pt).x;
  const start = projectToHud(p.x, p.y - p.lift, from, to, pt).y;
  const chips = popCeil(arena.registry.get(CHIP_RECTS_KEY) as HudRect[][] | undefined, hx - hw / 2, hx + hw / 2);
  const ceil = ceilUnderChip(chips, arena.registry.get(HUD_AVOID_KEY) as HudRect[][] | undefined, hx - hw / 2, hx + hw / 2, start, (p.text.displayHeight / from.h) * to.h);
  const ceilWorld = projectToHud(hx, ceil, to, from, pt).y;
  // Pushed back down by the ceiling: go under the damage pops and call-outs there rather than print on them.
  if (bottom < ceilWorld + p.text.displayHeight) bottom = dropUnderRectLists(p.x, ceilWorld + p.text.displayHeight, p.text.displayWidth / 2, p.text.displayHeight, words, NUMBER_POP_GAP);
  p.text.setPosition(p.x, bottom).setAlpha(look.alpha);
  st.ceils.set(p.id, { hudTop: projectToHud(p.x, bottom - p.text.displayHeight, from, to, pt).y, hudX0: hx - hw / 2, hudX1: hx + hw / 2, ceil });
  return true;
}

/** The test probe's read-out of the last frame. */
function readProbe(st: AuraState): AbilityFxProbe {
  return {
    auras: st.drawn,
    pops: st.pops.map((p) => {
      const c = st.ceils.get(p.id);
      return { id: p.id, word: p.word, x: p.text?.x ?? p.x, y: p.text?.y ?? p.y, top: (p.text?.y ?? p.y) - (p.text?.displayHeight ?? 0), hudTop: c?.hudTop ?? 0, hudX0: c?.hudX0 ?? 0, hudX1: c?.hudX1 ?? 0, ceil: c?.ceil ?? 0 };
    }),
    lashes: st.lashDrawn,
    castFx: st.kfx.length,
  };
}

export function mountAbilityAuraView(arena: Phaser.Scene, view: RenderView, reduceMotion: () => boolean): void {
  mountStingFx(arena, view, reduceMotion);
  const st: AuraState = {
    born: new Map(), drawn: [], pops: [], lashes: [], kfx: [], lashDrawn: [], aim: new Map(), simBox: new Map(), lastReady: new Map(), popId: 0, ceils: new Map(), lastRound: -1,
  };

  const draw = (): void => {
    const reduced = reduceMotion();
    const now = view.tick;
    const gfx = (st.g ??= arena.add.graphics().setDepth(DEPTH));
    gfx.clear();
    const glow = (st.glowG ??= arena.add.graphics().setDepth(DEPTH + 0.1));
    glow.clear();
    const anchor = drawAuras(view, st, gfx, glow, now, reduced);
    resetOnNewRound(view, st);
    detectHealAndSnag(view, st, anchor, now);
    detectCastFx(view, st, anchor, now);
    st.kfx = st.kfx.filter((f) => {
      const age = now - f.born;
      return age < 0 || paintCastFx(f, age, reduced, gfx, glow);
    });
    drawLashes(st, gfx, glow, now, reduced);
    st.pops = st.pops.filter((p) => updatePop(arena, st, p, anchor, now, reduced));
  };

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    states.delete(arena);
    st.g?.destroy();
    st.g = undefined;
    st.glowG?.destroy();
    st.glowG = undefined;
    for (const p of st.pops) p.text?.destroy();
    st.pops = [];
    st.ceils.clear();
    st.lashes = [];
    st.kfx = [];
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => readProbe(st));
}
