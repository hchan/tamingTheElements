import type Phaser from 'phaser';
import { EntityFlag, SimEventKind, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import {
  CALL_KO_PX, CALL_TICKS, FLASH_TICKS, RED_COLOR, RED_COLOR_HC, RED_DASH, activeLabel, barFlashPose, benchBarOf, benchLabel, callFit, callPose,
  callText, dashes, mainBarOf, placeCall, redSpan, tagHeld, tagLayout, tagLine, tagReadout, teamX, type Bar, type TagHero,
} from './tag-fx';
import { pillFontPx, pillWord, tagPill } from './slim-hud';
import { coreDisplayWidth, followFontPx, viewHeight, viewWidth } from '../boot/viewport';
import { BANNER_WAIT_TICKS, LaneWait, centreBusy, cutUp } from './banner-lanes';
import { CALL_MARGIN, HUD_DEPTH, cloneOf, clampCall, drawActiveFrame, drawBarFlash, drawChevron, drawFlashes, drawTagPill, hudText, poseCall, publishCallRect, type Flash, type HudBox } from './tag-view-draw';
import { styleCombatText } from './combat-text';
import { setTextColor } from './text-color';
import { ORB_RECTS_KEY } from './orb-clear';
import { COMBO_RECTS_KEY, TAG_CALL_KEY, hudFrame, viewOfCamera } from './arcade-hud';
import { arcadeBodyScale } from '../views/display-scale';
import { onSceneEnd } from '../views/scene-end';
import { localSideOf, localTwoOf, teamFor } from '../platform/local-side';
import { TAG_CALL_EVENT } from '../platform/battle-window-events';

/**
 * Phaser side of the Arcade tag-team view (WP-arcade-tag-view, FUN-DESIGN 2.6 and section 3). The weather view mounts it
 * (so it comes with the round view in every Arcade match, replays included) and hands it each tick's events; it is its
 * own chunk `tag-view` (vite.config.ts), so Classic never downloads it, and it builds nothing unless a side has two
 * heroes. In the Hud scene: the red life (rest cap above the health) as red dashes on every hero bar, a gold frame on the
 * active hero's bar, "IN Sindarosa" and "BENCH Pax 40% +20% red" lines (one per bench hero; 3v3 has two, `tagLayout`) and
 * a tag-cooldown bar with its word ("TAG 2.4s", "TAG READY") under each side's bars, and the announcer-style "TAG!" ("PAX
 * IN!" after a KO) on the tagging side. In the
 * Arena: the entrance flash at the entrance spot (a white core, a growing ring, gold after a KO, and speed lines sliding
 * in from the team's side). Live-region lines go through `say`. Reduced
 * motion keeps every word, ring and bar and drops the slide, the ring's growth and the scale-in. Per match: one Hud
 * Graphics and up to nine Hud Texts, one Arena Graphics and one Arena Text, made once; one Arena `postupdate` listener;
 * everything goes with the Arena or the Hud (shutdown or destroy).
 */

/**
 * Top centre of the player's swap slot, the third on the action bar (primary, secondary, then the partner; chapter 1 has
 * no Capture): `slotX(2) + SLOT_SIDE / 2` and `BAR_Y` of `action-bar.ts`, kept here (pinned by a test) because importing
 * that module would split the shared viewport code out of the phaser-config chunk.
 */
export const TAG_SLOT_X = 1 + 2 * 77 + 77 / 2;
export const TAG_SLOT_Y = 640;
/** Over the fighters (0) and the aim arrow (4), under the super dim (5). */
export { CALL_MARGIN };
const FLASH_DEPTH = 4.5;
const CALL_Y = 210;
const camView = { x: 0, y: 0, w: 0, h: 0 };
const spare: HudBox = { x: 0, y: 0, w: 0, h: 0 };
/** The shared call rect (created on first use); a scratch rect when the scene has no registry. */
function callRect(registry: Phaser.Data.DataManager | undefined): HudBox {
  if (!registry) return spare;
  let r = registry.get(TAG_CALL_KEY) as HudBox | undefined;
  if (!r) registry.set(TAG_CALL_KEY, (r = { x: 0, y: 0, w: 0, h: 0 }));
  return r;
}
const callPos = { x: 0, y: 0 };
const CALL_PX = 46;
const LINE_PX = 16;
const TAG_BOOST_MAX = 1.3;
const TAG_BOOST_REF_W = 900;
const TAG_ROW_PAD = 5;
const PREFS_POLL_TICKS = 50;

/** Text scale (1 to 1.3, up on narrow displays) and bench row height for a display width; width 0 counts as the reference. */
export function tagScale(displayWidth: number): { boost: number; rowH: number } {
  const boost = Math.min(TAG_BOOST_MAX, Math.max(1, TAG_BOOST_REF_W / (displayWidth || TAG_BOOST_REF_W)));
  return { boost, rowH: Math.round(LINE_PX * boost) + TAG_ROW_PAD };
}

interface TagPrefs {
  readonly reduceMotion: boolean;
  readonly highContrast: boolean;
}

/** Read-out for the test probe. */
interface TagState {
  /** Per team: the active line, a line per bench hero and the tag word (three '' for a one-hero side). */
  readonly lines: readonly (readonly string[])[];
  /** The call while it shows ('' otherwise) and its scale; the live entrance flashes. */
  readonly call: string;
  readonly callScale: number;
  /** The call's left and right edges in Hud px at its current scale (0, 0 when it is hidden): always inside 0..1280. */
  readonly callSpan: readonly [number, number];
  /** The call's box and the drawn head's top centre it hangs over, in Hud px (zeros when hidden). */
  readonly callBox: { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly headX: number; readonly headY: number };
  readonly flashes: number;
  readonly ko: boolean;
}

const states = new WeakMap<Phaser.Scene, () => TagState>();

/** The tag view's last frame in `arena` (test probe), or undefined in 1v1, before it mounts or after teardown. */
export function tagState(arena: Phaser.Scene): TagState | undefined {
  return states.get(arena)?.();
}

interface Hero extends TagHero {
  readonly id: number;
  readonly active: boolean;
}

/** Publishes the call's box at its pop scale, so damage numbers dodge it from the first frame, even while it is held. */
function publishCallPop(r: HudBox, c: Phaser.GameObjects.Text, ko: boolean, reduced: boolean): void {
  const sc = callFit(c.width, callPose(0, reduced, ko).scale, ko);
  r.w = c.width * sc;
  r.h = c.height * sc;
  r.x = c.x - r.w / 2;
  r.y = c.y - r.h / 2;
}

/** The Arena's character view pool, as far as the stinger needs it: the outgoing hero's drawn Image. */
export interface TagFighters {
  peek(id: number): { readonly image: Phaser.GameObjects.Image } | undefined;
}

/** Gathers one tag-in event's flash from the view: the outgoing hero's ghost, the entrance spot and both sprite names. */
function gatherTagIn(arena: Phaser.Scene, view: RenderView, e: SimEvent, fighters: TagFighters | undefined): { flash: Flash; from: string; to: string; ko: boolean; at?: { id: number; x: number; y: number } } {
  const team = e['team'] ?? 0;
  const out = { flash: { x: 0, y: 0, h: 0, team, from: view.tick, ko: false } as Flash, from: '', to: '', ko: false, at: undefined as { id: number; x: number; y: number } | undefined };
  view.forEachCharacter((c) => {
    if (c.id === e['from']) {
      out.from = c.sprite;
      // The outgoing hero is down: the death auto-swap's KO entrance.
      out.ko = (c.flags & EntityFlag.dead) !== 0;
      const src = fighters?.peek(c.id)?.image;
      // Hidden: tagged in and gone before a frame drew it, so its image is empty or from an earlier spell on stage.
      if (src?.visible) out.flash.out = cloneOf(arena, src, c.h);
    }
    if (c.id === e['to']) {
      out.to = c.sprite;
      Object.assign(out.flash, { x: c.x + c.w / 2, y: c.y + c.h / 2, h: c.h });
      out.at = { id: c.id, x: c.x + c.w / 2, y: c.y };
    }
  });
  out.flash.ko = out.ko;
  return out;
}

/** The Hud objects of the tag view: its Graphics, per team [lines, tag word] and the call. */
interface TagParts { g: Phaser.GameObjects.Graphics; texts: Phaser.GameObjects.Text[][]; call: Phaser.GameObjects.Text }

/** The test probe's read-out of one frame. */
function readState(parts: TagParts | undefined, lines: string[][], flashes: Flash[], headX: number, headY: number): TagState {
  const c = parts?.call;
  const on = c?.visible === true;
  const w = c?.displayWidth ?? 0;
  const h = c?.displayHeight ?? 0;
  return {
    lines: lines.map((l) => [...l]), call: c && on ? c.text : '', callScale: c?.scaleX ?? 1,
    callSpan: c && on ? [c.x - w / 2, c.x + w / 2] : [0, 0],
    callBox: c && on ? { x: c.x - w / 2, y: c.y - h / 2, w, h, headX, headY } : { x: 0, y: 0, w: 0, h: 0, headX: 0, headY: 0 },
    flashes: flashes.length, ko: flashes.some((f) => f.ko),
  };
}

/** Collects each side's heroes from the view into `teams`. */
function readTeams(view: RenderView, teams: [Hero[], Hero[]]): void {
  teams[0] = [];
  teams[1] = [];
  view.forEachCharacter((c) => {
    const dead = (c.flags & EntityFlag.dead) !== 0;
    teams[c.team]?.push({
      id: c.id, sprite: c.sprite, hp: c.hp, maxHp: c.maxHp, restCap: c.restCap, dead, element: c.element,
      active: !dead && (c.flags & EntityFlag.benched) === 0,
    });
  });
}

/** The red life (rest cap above the health) as dashes on a hero's bar. */
function drawRed(g: Phaser.GameObjects.Graphics, b: Bar, h: Hero, highContrast: boolean): void {
  if (h.dead || h.restCap <= h.hp) return;
  const [x0, x1] = redSpan(b, h);
  g.lineStyle(b.line - 2, highContrast ? RED_COLOR_HC : RED_COLOR, 1);
  for (const [a, z] of dashes(x0, x1, RED_DASH)) g.lineBetween(a, b.y, z, b.y);
}

/** What `drawTeamHud` reads and keeps between frames. */
interface HudCtx {
  readonly view: RenderView;
  readonly lines: string[][];
  /** Per team: whether the sim refused a tag at the last draw (the pill is then unlit even when its cooldown is full). */
  readonly held: boolean[];
  readonly barFlash: [number, number];
  readonly flashRect: HudBox;
  readonly barPose: { on: boolean; rim: number; wash: number; color: number; width: number; glintX: number; glintW: number };
  /** The word boost for the window as it is now. */
  boost: number;
  reduced: boolean;
  highContrast: boolean;
}

/** One side's HUD: red dashes, the active frame, the bar flash, the tag pill and the changed lines. */
function drawTeamHud(g: Phaser.GameObjects.Graphics, texts: readonly Phaser.GameObjects.Text[][], team: number, t: readonly Hero[], c: HudCtx): void {
  const { view, highContrast } = c;
  const main = mainBarOf(team);
  const active = t.find((h) => h.active);
  const bench = t.filter((h) => h !== active);
  if (active) {
    drawRed(g, main, active, highContrast);
    drawActiveFrame(g, main, highContrast);
  }
  const bt = view.tick - (c.barFlash[team] ?? -FLASH_TICKS);
  if (active && barFlashPose(bt, c.reduced, highContrast, c.barPose).on) drawBarFlash(g, team, c.barPose, c.flashRect);
  bench.forEach((h, i) => { drawRed(g, benchBarOf(team, i), h, highContrast); });
  const bar = view.actionBar(team);
  const tag = tagReadout(bar ? bar.swapReadyTick - bar.tick : 0, !active || bench.every((h) => h.dead));
  // One line per bench row (an empty one if a hero is missing), so the texts keep their rows.
  const benchLines = Array.from({ length: t.length - 1 }, (_, i) => {
    const h = bench[i];
    return h ? benchLabel(h) : '';
  });
  const line = [active ? activeLabel(active.sprite) : '', ...benchLines, tag.label];
  const held = tagHeld(view.arcade()?.swapBlock(team === 1 ? 1 : 0) ?? 0);
  const relight = held !== c.held[team];
  c.held[team] = held;
  drawTagPill(g, team, tag.fill, highContrast, held);
  const prev = c.lines[team] ?? line;
  line.forEach((l, i) => {
    const o = texts[team]?.[i];
    if (o && (prev[i] !== l || (relight && i === line.length - 1))) setTextColor(o.setText(i === line.length - 1 ? pillWord(l) : l), i === line.length - 1 && tag.fill >= 1 && !held ? '#c9b27a' : i ? '#e0e0e0' : '#ffffff');
    if (o) followFontPx(o, i === line.length - 1 ? pillFontPx(o.text, c.boost) : LINE_PX * c.boost);
  });
  c.lines[team] = line;
}

/** The Hud objects: its Graphics, per team the hidden IN and BENCH lines (probe) and the tag word, and the call. */
function buildParts(hud: Phaser.Scene, teams: readonly (readonly Hero[])[], layouts: readonly (ReturnType<typeof tagLayout> | undefined)[], boost: number): TagParts {
  return {
    g: hud.add.graphics().setDepth(HUD_DEPTH),
    texts: teams.map((t, team) =>
      t.length < 2
        ? []
        : (layouts[team]?.rows ?? []).map((_, i, all) => {
            // The slim HUD shows only the tag word (as a compact pill); the IN and BENCH lines stay as hidden texts for the probe.
            const o = hudText(hud, LINE_PX * boost, 4);
            if (i < all.length - 1) return o.setVisible(false);
            const pill = tagPill(team);
            return o.setFontSize(Math.round(12 * boost)).setPosition(pill.x, pill.wordY).setVisible(true);
          }),
    ),
    call: styleCombatText(hudText(hud, CALL_PX, 4), 'call').setOrigin(0.5).setVisible(false),
  };
}

/**
 * Tracks the entering hero's drawn head into the Hud frame (the camera pans; the call hangs a fixed gap over the DRAWN head, as
 * Arcade sprites grow about the feet, under the chips and clear of the combo readouts) and draws the chevron unless `held`.
 * Returns the moved spot and the head's Hud position (undefined without a camera).
 */
function trackCall(arena: Phaser.Scene, view: RenderView, call: Phaser.GameObjects.Text, at0: { x: number; y: number; id: number }, held: boolean, ko: boolean, fx: Phaser.GameObjects.Graphics): { at: { x: number; y: number; id: number }; head?: { x: number; y: number } } {
  let callAt = at0;
  view.forEachCharacter((c) => {
    if (c.id !== callAt.id) return;
    callAt = { id: c.id, x: c.x + c.w / 2, y: c.y - c.h * (arcadeBodyScale(c.sprite, c.h) - 1) };
  });
  const cam = (arena.cameras as Phaser.Cameras.Scene2D.CameraManager | undefined)?.main;
  if (!cam) return { at: callAt };
  const v = viewOfCamera(cam, camView);
  // On a wide view the Hud camera shows more than 1280 across: project into its real frame, not a fixed 1280 (DMGNUM-1).
  const frame = hudFrame(viewWidth(arena), undefined, viewHeight(arena));
  const hx = frame.x + ((callAt.x - v.x) / (v.w || 1)) * frame.w;
  const hy = ((callAt.y - v.y) / (v.h || 1)) * frame.h;
  const registry = arena.registry as Phaser.Data.DataManager | undefined;
  const avoid = registry?.get(COMBO_RECTS_KEY) as HudBox[] | undefined;
  const orbs = registry?.get(ORB_RECTS_KEY) as HudBox[] | undefined;
  const at = placeCall(hx, hy, call.displayWidth / 2, call.displayHeight, avoid ?? [], callPos, frame.x + frame.w / 2, orbs);
  call.setPosition(at.x, at.y);
  // The chevron waits with the call (held under a banner).
  if (!held) drawChevron(fx, hx, hy, ko);
  return { at: callAt, head: { x: hx, y: hy } };
}

/**
 * Mounts the tag view (Arena `arena`, HUD `hud`) for `view` when a side has two heroes, and returns the event consumer
 * that passes the events on to `then`; with one hero a side it builds nothing and returns `then`.
 */
export function mountTagView(
  arena: Phaser.Scene,
  hud: Phaser.Scene,
  view: RenderView,
  say: (line: Announcement) => void,
  prefs: () => TagPrefs,
  then?: (events: readonly SimEvent[]) => void,
  fighters?: TagFighters,
): ((events: readonly SimEvent[]) => void) | undefined {
  const teams: [Hero[], Hero[]] = [[], []];
  const read = (): void => { readTeams(view, teams); };
  read();
  if (teams[0].length < 2 && teams[1].length < 2) return then;

  // Up to 1.3x on a phone, so the longest bench line still ends left of the round pips.
  const { boost, rowH } = tagScale(coreDisplayWidth(hud));
  const layouts = teams.map((t) => tagLayout(t.length, rowH, boost));
  const fx = arena.add.graphics().setDepth(FLASH_DEPTH);
  /** The Hud objects, made once the Hud scene runs (as the round view). */
  let parts: TagParts | undefined;
  const build = (): void => {
    parts = buildParts(hud, teams, layouts, boost);
    shownTick = -1;
  };

  let callFrom = -CALL_TICKS;
  /** The entering hero's world spot (top centre): the TAG! call hangs over it, a chevron points down at it. */
  let callAt: { x: number; y: number; id: number } | undefined;
  let callReduced = false;
  let headX = 0;
  let headY = 0;
  let callKo = false;
  let shownTick = -1;
  /** The entrance call waits (up to LANE_MAX_WAIT_TICKS) while the super cut-in or the round banner holds the centre. */
  const wait = new LaneWait();
  let lastNow = -1;
  /** Live entrance flashes: centre, height, team, start tick, KO. */
  /** The view tick each team's incoming-hero bar flash started (-FLASH_TICKS when none). */
  const ctx: HudCtx = {
    view, boost, lines: [['', '', ''], ['', '', '']], held: [false, false], barFlash: [-FLASH_TICKS, -FLASH_TICKS], flashRect: { x: 0, y: 0, w: 0, h: 0 },
    barPose: { on: false, rim: 0, wash: 0, color: 0, width: 2, glintX: 0, glintW: 0 }, reduced: prefs().reduceMotion, highContrast: prefs().highContrast,
  };
  const flashes: Flash[] = [];

  /** The HUD, redrawn when the view tick moves (at most 50 times a second). */
  const drawHud = (g: Phaser.GameObjects.Graphics, texts: readonly Phaser.GameObjects.Text[][]): void => {
    read();
    g.clear();
    teams.forEach((t, team) => {
      if (t.length >= 2) drawTeamHud(g, texts, team, t, ctx);
    });
  };

  function draw(): void {
    const now = view.tick;
    const call = parts?.call;
    // A resize or full screen redraws the words even while no tick passes (paused).
    const boost = tagScale(coreDisplayWidth(hud)).boost;
    if (boost !== ctx.boost) {
      ctx.boost = boost;
      shownTick = -1;
    }
    if (parts && now !== shownTick) {
      shownTick = now;
      drawHud(parts.g, parts.texts);
    }
    // Lanes (banner-lanes.ts): a call that lands under the super cut-in or a banner starts when it clears.
    const dt = lastNow < 0 ? 0 : now - lastNow;
    lastNow = now;
    const held = call?.visible === true && now - callFrom < CALL_TICKS && wait.hold(centreBusy(arena.registry), dt, cutUp(arena.registry) ? undefined : BANNER_WAIT_TICKS);
    if (held) callFrom += dt;
    const age = now - callFrom;
    fx.clear();
    // Scale first: the call is then placed at the size it is drawn at, so the pop-in does not reach over the orb row.
    if (call?.visible) poseCall(call, age, held, callReduced, callKo);
    if (call?.visible && callAt) {
      const tr = trackCall(arena, view, call, callAt, held, callKo, fx);
      callAt = tr.at;
      if (tr.head) [headX, headY] = [tr.head.x, tr.head.y];
    }
    if (call?.visible) clampCall(call);
    publishCallRect(callRect(arena.registry), call);
    drawFlashes(fx, flashes, now, ctx.reduced);
  }

  const consume = (events: readonly SimEvent[]): void => {
    if (view.tick % PREFS_POLL_TICKS === 0) {
      const p = prefs();
      ctx.reduced = p.reduceMotion;
      ctx.highContrast = p.highContrast;
    }
    for (const e of events) {
      // A new round starts clean: a call still up when time ran out would ride under the ROUND banner.
      if (e.kind === SimEventKind.roundStarted) parts?.call.setVisible(false);
      if (e.kind !== SimEventKind.tagIn) continue;
      const team = e['team'] ?? 0;
      const g = gatherTagIn(arena, view, e, fighters);
      const { flash, from, to, ko } = g;
      if (g.at) callAt = g.at;
      flashes.push(flash);
      for (const old of flashes.splice(0, flashes.length - 4)) old.out?.img.destroy();
      callFrom = view.tick;
      // QA r41: the first-run card leaves the action bar clear while a tag call plays.
      if (typeof window !== 'undefined') window.dispatchEvent(new Event(TAG_CALL_EVENT));
      wait.reset();
      ctx.barFlash[team === 1 ? 1 : 0] = view.tick;
      callReduced = ctx.reduced;
      callKo = ko;
      if (parts) styleCombatText(parts.call.setText(callText(to, ko)), ko ? 'ko' : 'call');
      if (parts) {
        const c = parts.call.setFontSize(ko ? CALL_KO_PX : CALL_PX).setPosition(teamX(team) + 320, CALL_Y).setVisible(true);
        publishCallPop(callRect(arena.registry), c, ko, ctx.reduced);
      }
      say(tagLine(teamFor(team, localSideOf(arena)), from, to, ko, localTwoOf(arena))); // the words are the local side's; positions stay by team
    }
    then?.(events);
  };

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    hud.events.off('create', build).off('shutdown', off).off('destroy', off);
    states.delete(arena);
    (arena.registry as Phaser.Data.DataManager | undefined)?.remove(TAG_CALL_KEY);
    for (const o of [fx, parts?.g, parts?.call, ...(parts?.texts.flat() ?? [])]) o?.destroy();
    for (const f of flashes) f.out?.img.destroy();
    parts = undefined;
  };
  if (hud.sys.isActive()) build();
  else hud.events.once('create', build);
  arena.events.on('postupdate', draw);
  for (const s of [arena, hud]) onSceneEnd(s, off);
  states.set(arena, () => {
    draw();
    return readState(parts, ctx.lines, flashes, headX, headY);
  });
  return consume;
}
