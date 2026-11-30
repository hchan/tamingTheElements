import type Phaser from 'phaser';
import { EntityFlag, ROUND_TIMER_TICKS, SimEventKind, type RenderView, type SimEvent } from '@core/index';
import { ELEMENT_COLORS } from '../fx/element-colors';
import { BANNER_BAND_COLOR, BANNER_BAND_ALPHA, BANNER_BAND_ALPHA_HC, bannerBandFor, bannerColorFor, bannerFrame, bannerSizeFor, cardColorFor, cardFrame, haloFor, isIntroBanner, type BandStrip, type CardFrame } from './round-cards';
import { heroName } from './tag-fx';
import type { Announcement } from '../a11y/announcer';
import { LOGICAL_WIDTH, phoneBoost, resolutionOf } from '../boot/viewport';
import { mountDefenceView, type Fighters } from '../fx/defence-view';
import { mountWeatherView } from '../fx/weather-view';
import {
  FINAL_SECONDS_CUE, PIP_R, PIP_Y, RoundAnnouncer, finalSecondsActive, timerPulse, pipPairCentre, TICK_MS, LOW_TIMER_COLOR, TIMER_COLOR, TIMER_PX, TIMER_X, TIMER_Y, bannerScale, pips, timerStyle,
} from './round-announcer';
import { bannerDims, easeClear, fighterUnder, type Box } from './banner-clear';
import { screenBox } from './screen-box';
import { bannerDraws, cutUp, fightYields, introClockStart } from './banner-lanes';
import { RESULT_TICKS } from './round-result';
import { mountResultView, type ResultState } from './round-result-view';

/**
 * Phaser side of the Arcade round announcer (WP-arcade-announcer-view): the round timer and the round-win pips at the
 * top centre of the HUD, and the big centred banner. The Arena imports this module only in an Arcade match (its own
 * lazy chunk, so Classic never downloads it) and draws into the Hud scene, so the Arena camera's shake and super punch-in
 * never move it. Per match: two banner texts, one timer text and one pip Graphics, made once and reused; one Hud
 * `update` listener; everything goes with the Arena or the Hud (shutdown or destroy).
 */

/** Over the HUD (100-102) and its damage numbers. */
/** Fight time the first-run card stays after FIGHT! ends: 2.5 s at 50 Hz (FIRST_RUN_MS). Fight time, not wall clock. */
export const FIGHT_SETTLED_TICKS = 125;
export const DEPTH = 110;
/** Above the centre pad's label (y 330 to 345) and below the weather called line (y 268). */
const BANNER_Y = 304;
const MAIN_PX = 52;
const SUB_PX = 28;
const SUB_GAP = 48;
/** Name cards: big engraved names at each screen edge, above the fighters. */
const CARD_PX = 54;
const CARD_Y = 200;
const CARD_MARGIN = 64;
const WON_COLOR = 0xb8964a;
/** The word under each side's round pips, so they are not read as super charge. */
const PIP_LABEL_PX = 13;

/** Least gap (logical px) the two WINS captions keep between them (30 is about 13 screen px at 568x320, QA r79); wider captions (phones) hug the timer side so they never run together. */
const PIP_LABEL_GAP = 30;
/** The WINS caption goes under its pair of pips; when two centred captions would be closer than PIP_LABEL_GAP, each one's inner edge sits PIP_LABEL_GAP / 2 off the timer's centre line instead. */
export function placePipLabel(t: Phaser.GameObjects.Text, team: 0 | 1): Phaser.GameObjects.Text {
  const y = PIP_Y + PIP_R + 3;
  const centre = pipPairCentre(team);
  if (2 * Math.abs(centre - TIMER_X) - t.width >= PIP_LABEL_GAP) return t.setOrigin(0.5, 0).setPosition(centre, y);
  return t.setOrigin(team === 0 ? 1 : 0, 0).setPosition(TIMER_X + (team === 0 ? -PIP_LABEL_GAP / 2 : PIP_LABEL_GAP / 2), y);
}

/** Banner fade: in over the first 8 ticks, out over the last 12 (none with reduced motion). */
const FADE_IN_TICKS = 4;
const FADE_OUT_TICKS = 12;

export interface RoundPrefs {
  readonly reduceMotion: boolean;
  readonly highContrast: boolean;
}

/** Read-out for the test probe. */
export interface RoundState {
  readonly main: string;
  readonly sub: string;
  readonly visible: boolean;
  readonly scale: number;
  readonly timer: string;
  readonly timerColor: string;
  /** "FINAL SECONDS" while the timer is in its last 10 s of a fight, else empty. */
  readonly cue: string;
  /** The round-start name cards (left, right) while shown, else empty strings. */
  readonly cards: readonly [string, string];
  /** Core alpha of the dark band behind a small banner drawn now (0 when there is none). */
  readonly band: number;
  readonly won: readonly [number, number];
  /** The result card under the banner ("YOU WIN" and what happened). */
  readonly result: ResultState;
}

const states = new WeakMap<Phaser.Scene, () => RoundState>();

/** The round HUD drawn in `hud` (test probe), or undefined before it is built or after teardown. */
export function roundState(hud: Phaser.Scene): RoundState | undefined {
  return states.get(hud)?.();
}

interface Banner { main: string; sub: string; from: number; until: number; reduced: boolean; hc: boolean }

/** Everything the round HUD draws from and remembers between frames (one per mounted view). */
interface Ctx {
  readonly arena: Phaser.Scene;
  readonly hud: Phaser.Scene;
  readonly view: RenderView;
  readonly prefs: () => RoundPrefs;
  readonly fighters: Fighters | undefined;
  readonly results: ReturnType<typeof mountResultView>;
  readonly banner: Banner;
  parts: RoundParts | undefined;
  /** The view tick the last round result card ends: an intro banner's clock (fade, scale-in, name cards) starts then, not under the card. */
  cardEnd: number;
  fightOverSent: boolean;
  settleAt: number;
  settledSent: boolean;
  /** The start tick of the FIGHT! banner a super cut in on (qa-r43): it is dropped for good, not redrawn over the burst that outlives the cut-in. */
  fightDropped: number;
  /** Eased alpha multiplier that keeps FIGHT! / ROUND off the fighters (banner-clear.ts, QA r117). */
  clear: number;
  /** The live fighters' sprite boxes in logical screen px, reused each frame. */
  readonly fighterBoxes: Box[];
  readonly cardStrips: BandStrip[];
  readonly cardBandKeys: [string, string];
  readonly cardState: CardFrame;
  readonly cardNames: [string, string];
  readonly cardColors: [string, string];
  shownHalo: number;
  readonly strips: BandStrip[];
  shownBand: string;
  bandCore: number;
  shownSize: number;
  cardsFor: number;
  shownTimer: string;
  shownCue: string;
  readonly shownWon: [number, number];
  shownColor: string;
  scale: number;
}

function newCtx(arena: Phaser.Scene, hud: Phaser.Scene, view: RenderView, prefs: () => RoundPrefs, fighters: Fighters | undefined, results: Ctx['results']): Ctx {
  return {
    arena, hud, view, prefs, fighters, results,
    banner: { main: '', sub: '', from: 0, until: 0, reduced: false, hc: false },
    parts: undefined, cardEnd: -1, fightOverSent: false, settleAt: -1, settledSent: false, fightDropped: -1, clear: 1, fighterBoxes: [],
    cardStrips: [], cardBandKeys: ['', ''], cardState: { alpha: 0, offset: 0 }, cardNames: ['', ''], cardColors: ['#e8dcc0', '#e8dcc0'],
    shownHalo: -1, strips: [], shownBand: '', bandCore: 0, shownSize: 1, cardsFor: -1, shownTimer: '', shownCue: '', shownWon: [-1, -1], shownColor: '', scale: 1,
  };
}

/** When the banner's clock starts: its own start, or for an intro banner the end of the result card. */
function clockFrom(c: Ctx): number {
  return isIntroBanner(c.banner.main) ? introClockStart(c.banner.from, c.cardEnd) : c.banner.from;
}

/** Reads the live fighters' sprite boxes in logical screen px (from the Arena's camera). */
function readFighterBoxes(c: Ctx): void {
  const { arena, fighters, fighterBoxes } = c;
  fighterBoxes.length = 0;
  if (!fighters || !(arena as { cameras?: unknown }).cameras) return;
  const box = screenBox(arena);
  c.view.forEachCharacter((ch) => {
    if ((ch.flags & (EntityFlag.dead | EntityFlag.benched)) !== 0) return;
    const img = fighters.peek(ch.id)?.image;
    if (!img?.visible) return;
    const b = img.getBounds();
    fighterBoxes.push({ x: (b.x - box.x) / box.scale, y: (b.y - box.y) / box.scale, w: b.width / box.scale, h: b.height / box.scale });
  });
}

/** A soft warm glow behind a KO or FIGHT! call (stacked additive ellipses); redrawn only when its strength changes. */
function drawHalo(c: Ctx, k: number): void {
  if (!c.parts) return;
  const q = Math.round(k * 50);
  if (q === c.shownHalo) return;
  c.shownHalo = q;
  c.parts.halo.clear().setVisible(q > 0);
  for (let i = 0; i < 6 && q > 0; i++) {
    c.parts.halo.fillStyle(0xffd88a, (q / 50) * 0.1).fillEllipse(TIMER_X, BANNER_Y, 760 - i * 90, 190 - i * 22);
  }
}

/** The feathered dark band behind a small banner, redrawn only when its quantised alpha or bounds change. */
function drawBand(c: Ctx, on: boolean, fade: number): void {
  const { parts, banner, strips } = c;
  if (!parts) return;
  const m = parts.main;
  const s = parts.sub;
  const subOn = s.visible && banner.sub !== '';
  const halfW = Math.max((m.displayWidth) / 2, subOn ? s.displayWidth / 2 : 0);
  const top = m.y - m.displayHeight / 2;
  const bottom = subOn ? s.y + s.displayHeight : m.y + m.displayHeight / 2;
  const n = on ? bannerBandFor(banner.main, fade, banner.hc, TIMER_X, top, bottom, halfW, strips) : 0;
  c.bandCore = n > 0 ? (banner.hc ? BANNER_BAND_ALPHA_HC : BANNER_BAND_ALPHA) * fade : 0;
  const key = n === 0 ? '' : `${String(Math.round(fade * 50))}|${String(Math.round(top))}|${String(Math.round(bottom))}|${String(Math.round(halfW))}|${banner.hc ? "h" : "n"}`;
  if (key === c.shownBand) return;
  c.shownBand = key;
  parts.band.clear().setVisible(n > 0);
  fillStrips(parts.band, strips, n);
}

/** The active hero of each side, read once per intro. */
function readCards(c: Ctx): void {
  c.cardNames[0] = '';
  c.cardNames[1] = '';
  c.view.forEachCharacter((ch) => {
    if ((ch.flags & (EntityFlag.dead | EntityFlag.benched)) !== 0 || ch.team > 1 || c.cardNames[ch.team] !== '') return;
    c.cardNames[ch.team] = heroName(ch.sprite).toUpperCase();
    c.cardColors[ch.team] = cardColorFor(ELEMENT_COLORS[ch.element]);
  });
}

/** Hides both name cards and their bands. */
function hideCards(c: Ctx, parts: RoundParts): void {
  c.cardsFor = -1;
  for (const t of parts.cards) t.setVisible(false);
  for (const team of [0, 1] as const) if (c.cardBandKeys[team] !== '') { c.cardBandKeys[team] = ''; parts.cardBands[team].clear().setVisible(false); }
}

/** The feathered dark strip behind one name card, redrawn only when its quantised alpha or place changes. */
function drawCardBand(c: Ctx, parts: RoundParts, team: 0 | 1, t: Phaser.GameObjects.Text, edge: number): void {
  const w = t.displayWidth;
  const cx = team === 0 ? edge + w / 2 : edge - w / 2;
  const n = bannerBandFor('ROUND', c.cardState.alpha, c.banner.hc, cx, CARD_Y - t.displayHeight / 2, CARD_Y + t.displayHeight / 2, w / 2, c.cardStrips);
  const key = `${String(Math.round(c.cardState.alpha * 50))}|${String(Math.round(cx))}|${String(Math.round(w))}|${c.banner.hc ? 'h' : 'n'}`;
  if (key === c.cardBandKeys[team]) return;
  c.cardBandKeys[team] = key;
  const g = parts.cardBands[team];
  g.clear().setVisible(true);
  fillStrips(g, c.cardStrips, n);
}

function drawCards(c: Ctx, on: boolean, tick: number): void {
  const { parts, banner, cardState, cardNames } = c;
  if (!parts) return;
  if (!on || !isIntroBanner(banner.main)) {
    hideCards(c, parts);
    return;
  }
  if (c.cardsFor !== banner.from) {
    c.cardsFor = banner.from;
    readCards(c);
  }
  cardFrame(tick - clockFrom(c), banner.until - clockFrom(c), banner.reduced, cardState);
  for (const team of [0, 1] as const) {
    const t = parts.cards[team];
    if (t.text !== cardNames[team]) t.setText(cardNames[team]);
    // The slide runs inward from the resting place (qa-r15, HF2-4: never nearer the edge than CARD_MARGIN).
    const edge = team === 0 ? CARD_MARGIN + cardState.offset : LOGICAL_WIDTH - CARD_MARGIN - cardState.offset;
    const shown = cardState.alpha > 0 && cardNames[team] !== '';
    t.setColor(c.cardColors[team]).setPosition(edge, CARD_Y).setAlpha(cardState.alpha).setVisible(shown);
    if (shown) drawCardBand(c, parts, team, t, edge);
    else if (c.cardBandKeys[team] !== '') {
      c.cardBandKeys[team] = '';
      parts.cardBands[team].clear().setVisible(false);
    }
  }
}

/** Fires the DOM events keyed to the FIGHT! banner running out and the first-run card settling (fight time, not wall clock). */
function fireFightEvents(c: Ctx, tick: number): void {
  // The FIGHT! banner has run out (tick based): the first-run card (app/first-run-hint.ts, FIGHT_OVER_EVENT) may now appear; a literal keeps that card out of this lazy chunk.
  if (c.banner.main === 'FIGHT!' && tick >= c.banner.until && !c.fightOverSent && typeof window !== 'undefined') {
    c.fightOverSent = true;
    c.settleAt = tick + FIGHT_SETTLED_TICKS;
    window.dispatchEvent(new Event('tte:fight-over'));
  }
  // Fight time, not wall clock: the first-run card (FIGHT_SETTLED_EVENT in app/first-run-hint.ts) fades once, FIGHT_SETTLED_TICKS after FIGHT! ends.
  if (c.settleAt >= 0 && !c.settledSent && tick >= c.settleAt && typeof window !== 'undefined') {
    c.settledSent = true;
    window.dispatchEvent(new Event('tte:fight-settled'));
  }
}

/** Whether the banner is drawn now. Lanes (banner-lanes.ts): the super cut-in outranks the banner; an intro banner waits out the round result card. */
function bannerOn(c: Ctx, tick: number): boolean {
  const { banner, hud, results } = c;
  if (banner.main === 'FIGHT!' && cutUp(hud.registry)) c.fightDropped = banner.from;
  return banner.main !== '' && tick < banner.until && !fightYields(banner.main, banner.from, c.fightDropped) && bannerDraws(cutUp(hud.registry), results.result.state().visible, isIntroBanner(banner.main), results.result.state().compact);
}

/** Eases the clear multiplier toward keeping a dimming banner off the fighters. */
function updateClear(c: Ctx, on: boolean, parts: RoundParts): void {
  if (on && bannerDims(c.banner.main, isIntroBanner(c.banner.main))) {
    readFighterBoxes(c);
    const m = parts.main;
    c.clear = easeClear(c.clear, fighterUnder({ x: m.x - m.displayWidth / 2, y: m.y - m.displayHeight / 2, w: m.displayWidth, h: m.displayHeight }, c.fighterBoxes));
  } else c.clear = 1;
}

/** Sets the banner texts' size and colours for this frame. */
function styleBanner(c: Ctx, on: boolean, parts: RoundParts, size: number): void {
  const { banner } = c;
  if (on && size !== c.shownSize) {
    c.shownSize = size;
    // Big calls get a hard, thick outline so they stay solid over floor detail and damage numbers.
    parts.main.setFontSize(MAIN_PX * size).setStroke('#0a0806', size > 1 ? 12 : 10);
  }
  if (on) {
    parts.main.setColor(bannerColorFor(banner.main, banner.hc));
    parts.sub.setColor(banner.hc ? '#ffffff' : '#ece2c8');
  }
}

/** The round timer and the round-win pips, redrawn only on change. */
function drawTimerAndPips(c: Ctx, parts: RoundParts, ar: NonNullable<ReturnType<RenderView['arcade']>>): void {
  // Before its first tick (round 0) the world has no timer yet: show the full one round 1 starts with.
  const left = ar.round === 0 ? ROUND_TIMER_TICKS : ar.timer;
  const style = timerStyle(left, ar.sudden);
  if (style.text !== c.shownTimer || style.color !== c.shownColor) {
    c.shownTimer = style.text;
    c.shownColor = style.color;
    // The number is the cue; the warning colour (and the word in sudden death) only adds to it.
    parts.timer.setText(style.text).setColor(style.color).setFontSize(style.px);
  }
  // Final seconds: a word (not only colour), and a pulse that reduced motion turns off.
  const final = finalSecondsActive(left, ar.phase, ar.round);
  const cue = final ? FINAL_SECONDS_CUE : '';
  if (cue !== c.shownCue) {
    c.shownCue = cue;
    parts.cue.setText(cue).setVisible(final);
  }
  parts.timer.setScale(timerPulse(c.view.tick, final, c.prefs().reduceMotion));
  if (ar.roundsWon[0] !== c.shownWon[0] || ar.roundsWon[1] !== c.shownWon[1]) {
    c.shownWon[0] = ar.roundsWon[0];
    c.shownWon[1] = ar.roundsWon[1];
    drawPips(parts.pips, c.shownWon, c.prefs().highContrast);
  }
}

function draw(c: Ctx): void {
  const { banner, hud, results } = c;
  const ar = c.view.arcade();
  const parts = c.parts;
  if (!parts || !ar) return;
  const tick = c.view.tick;
  fireFightEvents(c, tick);
  const on = bannerOn(c, tick);
  const slow = bannerScale((tick - clockFrom(c)) * TICK_MS, banner.reduced);
  // The damage numbers (Hud.drawArcade) thin out under a banner, so the stacked KO numbers never bury its caption.
  if (hud.registry.get('tte.banner') !== on) hud.registry.set('tte.banner', on);
  if (parts.main.text !== banner.main) parts.main.setText(banner.main);
  if (parts.sub.text !== banner.sub) parts.sub.setText(banner.sub);
  const frame = bannerFrame(banner.main, tick - clockFrom(c), banner.until - tick, banner.reduced, slow, FADE_IN_TICKS, FADE_OUT_TICKS);
  updateClear(c, on, parts);
  const fade = frame.alpha * c.clear;
  c.scale = frame.scale;
  const size = bannerSizeFor(banner.main);
  styleBanner(c, on, parts, size);
  parts.main.setVisible(on).setScale(c.scale).setAlpha(fade);
  parts.sub.setY(BANNER_Y + SUB_GAP + (size > 1 ? Math.round(MAIN_PX * (size - 1) * 0.55) : 0));
  drawHalo(c, on ? haloFor(banner.main, tick - clockFrom(c), banner.reduced) * c.clear : 0);
  drawCards(c, on, tick);
  // the result card says who won the round, so its duplicate under the banner is hidden while the card is up
  parts.sub.setVisible(on && banner.sub !== '' && !results.result.state().visible).setAlpha(Math.max(0, fade));
  drawBand(c, on, Math.max(0, fade));
  drawTimerAndPips(c, parts, ar);
}

/** The test probe's read-out (draws first, so it reads the current tick even between two rendered frames). */
function probe(c: Ctx): RoundState {
  draw(c);
  const { parts, cardNames } = c;
  return { main: c.banner.main, sub: c.banner.sub, visible: parts?.main.visible ?? false, scale: c.scale, timer: c.shownTimer, cue: c.shownCue, timerColor: c.shownColor, cards: [parts?.cards[0].visible ? cardNames[0] : '', parts?.cards[1].visible ? cardNames[1] : ''], band: c.bandCore, won: [c.shownWon[0], c.shownWon[1]], result: c.results.result.state() };
}

/** Destroys the game objects and clears the shared flags. */
function destroyParts(c: Ctx): void {
  c.hud.registry.set('tte.banner', false);
  c.results.destroy();
  const parts = c.parts;
  if (parts) for (const o of [parts.main, parts.sub, parts.timer, parts.cue, parts.pips, ...parts.pipLabels, parts.halo, parts.band, ...parts.cardBands, ...parts.cards]) o.destroy();
  c.parts = undefined;
}

/** The round-end sequence starts at the K.O. or the time call: DOM overlays (the first-run card, ROUND_OVER_EVENT in app/first-run-hint.ts) get out of its way; a literal keeps that card out of this lazy chunk. */
function notifyRoundOver(events: readonly SimEvent[]): void {
  if (typeof window !== 'undefined' && events.some((e) => e.kind === SimEventKind.ko || e.kind === SimEventKind.timeOver)) window.dispatchEvent(new Event('tte:round-over'));
}

/**
 * Mounts the round HUD for `view` in the `hud` scene (built once the Hud has run its `create`) and returns the event
 * consumer the Arena feeds every tick. `say` is the Arena's throttled live region; `prefs` the accessibility prefs,
 * read when a banner starts and when the pips change.
 */
export function mountRoundView(
  arena: Phaser.Scene,
  hud: Phaser.Scene,
  view: RenderView,
  say: (line: Announcement) => void,
  prefs: () => RoundPrefs,
  fighters?: Fighters,
): (events: readonly SimEvent[]) => void {
  // The defence and weather views (WP-arcade-defence-view, WP-arcade-weather-view) come with the round HUD, each in its
  // own chunk (vite.config.ts), so the Arena pays only for one more argument.
  const views = mountWeatherView(arena, hud, view, say, prefs, fighters && mountDefenceView(arena, view, say, prefs, fighters), fighters);
  const c = newCtx(arena, hud, view, prefs, fighters, mountResultView(hud, view, prefs));
  const { banner, results } = c;
  const announcer = new RoundAnnouncer({
    banner(main, sub, from, until): void {
      Object.assign(banner, { main, sub, from, until, reduced: prefs().reduceMotion, hc: prefs().highContrast });
    },
    say,
  }, () => view.arcade()?.sudden === true, () => results.result.detail());
  const a = view.arcade();
  if (a) announcer.sync(a, view.tick);

  const update = (): void => {
    const ar = view.arcade();
    if (ar) announcer.finalSeconds(ar);
    draw(c);
  };
  const build = (): void => {
    c.parts = buildParts(hud);
    hud.events.on('update', update);
    states.set(hud, () => probe(c));
    draw(c);
  };
  const off = (): void => {
    hud.events.off('create', build).off('update', update).off('shutdown', off).off('destroy', off);
    arena.events.off('shutdown', off).off('destroy', off);
    states.delete(hud);
    destroyParts(c);
  };
  if (hud.sys.isActive()) build();
  else hud.events.once('create', build);
  for (const s of [arena, hud]) s.events.once('shutdown', off).once('destroy', off);
  return (events) => {
    notifyRoundOver(events);
    for (const e of events) if (e.kind === SimEventKind.roundEnded) c.cardEnd = e.tick + RESULT_TICKS;
    results.result.consume(events);
    announcer.consume(events);
    views(events);
  };
}

type RoundParts = {
  main: Phaser.GameObjects.Text; sub: Phaser.GameObjects.Text; timer: Phaser.GameObjects.Text; cue: Phaser.GameObjects.Text; pips: Phaser.GameObjects.Graphics; pipLabels: Phaser.GameObjects.Text[];
  halo: Phaser.GameObjects.Graphics; cardBands: [Phaser.GameObjects.Graphics, Phaser.GameObjects.Graphics]; band: Phaser.GameObjects.Graphics; cards: [Phaser.GameObjects.Text, Phaser.GameObjects.Text];
};

/** The words: bone serif under a thick dark stroke, bold (QA r98: the banner was faint at phone sizes; the timer keeps its own stroke). */
function makeText(hud: Phaser.Scene, size: number, y: number, stroke: number, grim = false, x = TIMER_X): Phaser.GameObjects.Text {
  return hud.add
    .text(x, y, '', {
      fontFamily: 'Georgia, "Times New Roman", serif', fontSize: `${String(size)}px`, fontStyle: 'bold', color: grim ? '#ece2c8' : TIMER_COLOR, stroke: '#0a0806', strokeThickness: stroke,
      resolution: resolutionOf(hud),
    })
    .setDepth(DEPTH);
}

/** Creates every round HUD game object in the hud scene. */
function buildParts(hud: Phaser.Scene): RoundParts {
  const text = (size: number, y: number, stroke: number, grim = false, x = TIMER_X): Phaser.GameObjects.Text => makeText(hud, size, y, stroke, grim, x);
  return {
    main: text(MAIN_PX, BANNER_Y, 10, true).setOrigin(0.5),
    sub: text(SUB_PX, BANNER_Y + SUB_GAP, 6, true).setOrigin(0.5, 0),
    timer: text(TIMER_PX, TIMER_Y, 5).setOrigin(0.5, 0),
    cue: text(16, TIMER_Y + 10, 3, false, TIMER_X - 110).setOrigin(1, 0).setColor(LOW_TIMER_COLOR).setVisible(false),
    pips: hud.add.graphics().setDepth(DEPTH),
    // One WINS caption centred under each side's pair, so a count is never read as super charge.
    pipLabels: ([0, 1] as const).map(() => text(PIP_LABEL_PX, PIP_Y + PIP_R + 3, 3, true).setFontSize(Math.round(PIP_LABEL_PX * phoneBoost(hud, 1.7, 1100))).setText('WINS')).map((t, team) => placePipLabel(t, team === 0 ? 0 : 1)),
    halo: hud.add.graphics().setDepth(DEPTH - 1).setBlendMode('ADD').setVisible(false),
    band: hud.add.graphics().setDepth(DEPTH - 2).setVisible(false),
    cardBands: [hud.add.graphics().setDepth(DEPTH - 2).setVisible(false), hud.add.graphics().setDepth(DEPTH - 2).setVisible(false)],
    cards: [
      text(CARD_PX, CARD_Y, 12, true).setOrigin(0, 0.5).setVisible(false),
      text(CARD_PX, CARD_Y, 12, true).setOrigin(1, 0.5).setVisible(false),
    ],
  };
}

/** Paints the first `n` feathered strips onto a cleared band graphic. */
function fillStrips(g: Phaser.GameObjects.Graphics, strips: readonly BandStrip[], n: number): void {
  for (let i = 0; i < n; i++) {
    const r = strips[i];
    if (r) g.fillStyle(BANNER_BAND_COLOR, r.a).fillRect(r.x, r.y, r.w, r.h);
  }
}

/** Filled pips are won rounds, hollow ones are still to win: a shape cue, not only colour. */
function drawPips(g: Phaser.GameObjects.Graphics, won: readonly [number, number], highContrast: boolean): void {
  g.clear();
  for (const p of pips(won)) {
    g.fillStyle(p.won ? (highContrast ? 0xffffff : WON_COLOR) : 0x000000, p.won ? 1 : 0.5);
    g.fillCircle(p.x, PIP_Y, PIP_R);
    g.lineStyle(4, 0x000000, 1).strokeCircle(p.x, PIP_Y, PIP_R);
    g.lineStyle(highContrast ? 3 : 2, highContrast ? 0xffffff : 0xcfc6b0, 1).strokeCircle(p.x, PIP_Y, PIP_R - 1);
    // A won pip carries a dark check as well as its fill, so it never reads on colour alone.
    if (p.won) g.lineStyle(3, 0x000000, 1).lineBetween(p.x - 6, PIP_Y, p.x - 2, PIP_Y + 5).lineBetween(p.x - 2, PIP_Y + 5, p.x + 6, PIP_Y - 5);
  }
}
