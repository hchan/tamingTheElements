import type Phaser from 'phaser';
import { SimEventKind, WEATHER_CHARGE_FULL, arcadePlayfield, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { mountTagView, tagState } from '../hud/tag-view';
import { FIGHT_BANNER_TICKS } from '../hud/round-announcer';
import { ambientHud } from '../hud/ambient-badge';
import { ambientState } from './ambient-weather-view';
import { mute } from './grim-fx';
import { clearOfChips } from './pop-lanes';
import { emittersFrozen } from './weather-particles';
import { createWeatherParticles } from './weather-particles-view';
import {
  ARENA_H, BADGE_SHIFT, BADGE_X, BADGE_Y, BAR_H, CALL_GAP, CHARGE_BAR_W, CHARGE_Y, GLYPH, TALL_EXTRA,
  createHudBoxes, hex, layoutSkyBadge, makeParts, paintBadge, paintCharge, paintParticle, plate, type WeatherParts,
} from './weather-paint';
import {
  CALL_TICKS, MAX_PARTICLES, PARTICLE_COUNTS, SKY_TINTS, TICK_MS, WEATHER_COLORS, WEATHER_NAMES, WeatherFx,
  badgeFill, badgeLabel, callAlpha, weatherAlpha, callScale, chargeFill, chargeLabel, particle, progress, readyAlpha, tintAlpha, type Particle,
} from './weather-fx';

/**
 * Phaser side of the Arcade weather view (WP-arcade-weather-view, FUN-DESIGN 2.14 and section 3): a light sky tint and a
 * few particles per weather in the Arena (sun rays, rain streaks, sand, wind streaks, the eclipse dim and motes), and in
 * the Hud scene (so the Arena camera's shake and super punch-in never move them) a badge under the round pips (glyph,
 * word, seconds left and a notched time bar) and the called line ("Sunshine!"). The round view
 * (`hud/round-view.ts`, loaded by the Arena only in an Arcade match) mounts it and feeds it each tick's events; it is
 * its own chunk `weather-view` (vite.config.ts), so Classic never downloads it. The badge, tint and particles follow
 * `RenderView.arcade().weather` (so a replay or a late mount shows the weather up); the called line and the live-region
 * lines follow the events. Per match, on first use: two Arena Graphics, one Hud Graphics and two Hud Texts, reused; the
 * particles are computed into one reused object and drawn into a Graphics, so nothing allocates per frame. One Arena
 * `postupdate` listener; everything goes with the Arena or the Hud (shutdown or destroy). The painting (plates, glyphs,
 * particle strokes, the Hud box registry) lives in `weather-paint.ts`.
 */

export interface WeatherPrefs {
  readonly reduceMotion: boolean;
  readonly highContrast: boolean;
}

/** Read-out for the test probe. */
export interface WeatherState {
  /** The weather drawn (a `Weather` kind, 0 none), its badge text and time-bar fill (px). */
  readonly kind: number;
  readonly label: string;
  readonly fill: number;
  /** Sky tint alpha and the particles drawn on the last frame. */
  readonly tint: number;
  readonly particles: number;
  /** Emitters of the textured particle layers running (0 with reduced motion or no weather, Eclipse). */
  readonly emitters: number;
  /** The charge chip: team 0's charge (per mille), its text and the bar fill (px). */
  readonly charge: number;
  readonly chargeText: string;
  readonly chargeFill: number;
  /** The called line while it shows ('' otherwise) and its scale. */
  readonly call: string;
  readonly callScale: number;
  /** The ambient sky badge text drawn ('' when none) and its alpha. */
  readonly skyBadge: string;
  readonly skyAlpha: number;
  /** Opacity of the badge, chip and called line (0 under the super band or the TAG! call). */
  readonly alpha: number;
}

const states = new WeakMap<Phaser.Scene, () => WeatherState>();

/** The weather view's last frame in `arena` (test probe), or undefined before it mounts or after teardown. */
export function weatherState(arena: Phaser.Scene): WeatherState | undefined {
  return states.get(arena)?.();
}

/**
 * Mounts the weather view (Arena `arena`, HUD `hud`) for `view` and returns the event consumer the round view feeds every
 * tick, which passes the events on to `then` (the defence view's consumer, so the round view holds one). `say` is the
 * Arena's throttled live region; `prefs` the accessibility prefs (read on weather events and once a second).
 */
export function mountWeatherView(
  arena: Phaser.Scene,
  hud: Phaser.Scene,
  view: RenderView,
  say: (line: Announcement) => void,
  prefs: () => WeatherPrefs,
  then?: (events: readonly SimEvent[]) => void,
): (events: readonly SimEvent[]) => void {
  // The tag-team view (WP-arcade-tag-view, its own chunk) rides on this one: it builds nothing in 1v1.
  then = mountTagView(arena, hud, view, say, prefs, then);
  let reduced = prefs().reduceMotion;
  let highContrast = prefs().highContrast;
  let parts: WeatherParts | undefined;

  // View time: the view tick plus the frame time since it changed (capped below one tick, so it holds while paused).
  let tick = view.tick;
  let drawnTick = tick;
  let sub = 0;
  const now = (): number => tick + sub / TICK_MS;

  /** View tick of the last cast that changed the weather (the tint fades in from it); -Infinity: up before we mounted. */
  let startedAt = Number.NEGATIVE_INFINITY;
  let callFrom = Number.NEGATIVE_INFINITY;
  let callReduced = false;
  /** The round banners (ROUND n held until FIGHT!, then FIGHT! for a second) own the centre: the called line waits for them. */
  let bannerUntil = Number.NEGATIVE_INFINITY;
  const drawn = { badgeTop: 0, chipTop: 0, kind: 0, label: '', fill: -1, tint: 0, particles: 0, scale: 1, charge: -1, chargeText: '', chargeFill: 0, ready: 1, alpha: 1 };
  const skyHud = ambientHud();
  const sky = { text: '', alpha: 0, top: 0 };
  const pt: Particle = { x: 0, y: 0, dx: 0, dy: 0, r: 0, a: 0 };
  /** The grim textured particle layers (weather-particles-view.ts), on top of the Graphics streaks and grains below. */
  const wp = createWeatherParticles(arena);
  const { chipBox, badgeBox, statusChips, publish } = createHudBoxes(hud);

  /** The objects, made on the first frame the Hud runs. */
  const made = (): WeatherParts => (parts ??= makeParts(arena, hud));

  const fx = new WeatherFx(
    {
      start(): void {
        startedAt = now();
        made();
      },
      call(kind, flat): void {
        const c = made().call;
        c.setText(`${WEATHER_NAMES[kind - 1] ?? ''}!`).setColor(hex(mute(WEATHER_COLORS[kind - 1] ?? 0xffffff, 0.4, 0.75))).setVisible(true);
        callFrom = now();
        callReduced = flat;
      },
      end(): void {
        startedAt = Number.NEGATIVE_INFINITY;
      },
      say,
    },
    () => prefs().reduceMotion,
  );

  /** The badge: a dark plate, the weather's glyph, its word and seconds, and the notched time bar under them. */
  const drawBadge = (p: WeatherParts, kind: number, left: number): void => {
    const label = badgeLabel(kind, left);
    if (label !== drawn.label) p.label.setText(label).setVisible(true);
    const w = GLYPH + 8 + p.label.width;
    const x = BADGE_X + BADGE_SHIFT - w / 2;
    badgeBox.x = x - 8;
    badgeBox.w = w + 16;
    badgeBox.h = p.label.height + BAR_H + 12;
    // Slide the badge under any status chip it would hide (a second chip row reaches it); the called line follows it down.
    const badgeTop = clearOfChips(statusChips(), badgeBox.x, badgeBox.x + badgeBox.w, BADGE_Y - 4, badgeBox.h);
    const by0 = badgeTop + 4;
    const fill = badgeFill(left, w);
    badgeBox.y = badgeTop;
    if (label === drawn.label && kind === drawn.kind && fill === drawn.fill && badgeTop === drawn.badgeTop) return;
    drawn.badgeTop = badgeTop;
    drawn.label = label;
    drawn.fill = fill;
    p.label.setPosition(x + GLYPH + 8, by0);
    paintBadge(p.badge.clear(), kind, WEATHER_COLORS[kind - 1] ?? 0xffffff, x, by0, w, p.label.height, fill, highContrast);
  };

  /** The charge chip: its text, then a plate, the bar (notched in quarters) and, ready, a blinking border. */
  const drawCharge = (p: WeatherParts, pm: number, clock: number): void => {
    const ready = pm >= WEATHER_CHARGE_FULL;
    const alpha = ready ? readyAlpha(clock, reduced) : 1;
    const chipTop = clearOfChips(statusChips(), chipBox.x, chipBox.x + chipBox.w, CHARGE_Y - 4, p.chip.height + BAR_H + 12);
    const cy = chipTop + 4;
    chipBox.y = chipTop;
    if (pm === drawn.charge && alpha === drawn.ready && chipTop === drawn.chipTop) return;
    drawn.chipTop = chipTop;
    drawn.charge = pm;
    drawn.ready = alpha;
    const label = chargeLabel(pm);
    if (label !== drawn.chargeText) p.chip.setText(label);
    drawn.chargeText = label;
    drawn.chargeFill = chargeFill(pm, CHARGE_BAR_W);
    p.chip.setPosition(BADGE_X, cy);
    paintCharge(p.bar.clear(), cy, p.chip.height, drawn.chargeFill, ready, alpha, highContrast);
  };

  /** The ambient SKY badge: the cast badge's slot (the two never show together), a plate and its word. Speaks each change of sky. */
  const drawSky = (p: WeatherParts, a: number, castActive: boolean): void => {
    const f = skyHud(ambientState(arena), castActive, reduced);
    if (f.line) say(f.line);
    const alpha = f.badge ? a * f.badge.alpha : 0;
    const label = f.badge && alpha > 0 ? f.badge.label : '';
    if (label === '') {
      if (sky.text !== '') {
        p.sbadge.clear();
        p.slabel.setVisible(false);
        sky.text = '';
        sky.alpha = 0;
        badgeBox.w = 0;
      }
      return;
    }
    p.sbadge.setAlpha(alpha);
    p.slabel.setAlpha(alpha);
    sky.alpha = alpha;
    if (label !== sky.text) p.slabel.setText(label).setVisible(true);
    const { x, w, top } = layoutSkyBadge(badgeBox, statusChips(), p.slabel.width, p.slabel.height);
    if (label === sky.text && top === sky.top) return;
    sky.text = label;
    sky.top = top;
    p.slabel.setPosition(x + 8, top + 4);
    plate(p.sbadge.clear(), x, top, w, p.slabel.height + 8, highContrast);
  };

  /** The called line, timed on the view tick, under the badge. */
  const drawCall = (p: WeatherParts, clock: number, a: number): void => {
    if (!p.call.visible) return;
    const from = Math.max(callFrom, bannerUntil);
    const c = progress(clock, from, CALL_TICKS);
    drawn.scale = callScale(c, callReduced);
    if (c >= 1) p.call.setVisible(false);
    else p.call.setPosition(BADGE_X + BADGE_SHIFT, badgeBox.y + badgeBox.h + CALL_GAP + p.call.height / 2).setScale(drawn.scale).setAlpha(clock < from ? 0 : a * 0.85 * callAlpha(c));
  };

  /** The sky tint and the Graphics particles of `kind` (motion only: none with reduced motion). */
  const drawWeather = (p: WeatherParts, kind: number, clock: number, left: number): void => {
    drawBadge(p, kind, left);
    drawn.kind = kind;
    const tint = SKY_TINTS[kind - 1] ?? SKY_TINTS[0];
    drawn.tint = tintAlpha(kind, clock - startedAt, left, reduced);
    p.sky.clear().fillStyle(tint[0], drawn.tint).fillRect(0, -TALL_EXTRA, arcadePlayfield().w, ARENA_H + 2 * TALL_EXTRA);
    // Particles are motion only: none with reduced motion (the tint, badge and line carry the information).
    const fall = p.fall.clear();
    const n = reduced ? 0 : Math.min(MAX_PARTICLES, PARTICLE_COUNTS[kind - 1] ?? 0);
    const color = WEATHER_COLORS[kind - 1] ?? 0xffffff;
    const fade = drawn.tint / tint[1];
    wp.set(kind, reduced, arcadePlayfield().w);
    wp.setFade(fade);
    wp.setFrozen(emittersFrozen(sub, TICK_MS));
    for (let i = 0; i < n; i++) {
      particle(kind, i, clock, pt);
      paintParticle(fall, kind, color, pt, fade);
    }
    drawn.particles = n;
  };

  function draw(_time: number, delta: number): void {
    if (drawnTick !== tick) sub = 0;
    else sub = Math.min(TICK_MS - 1, sub + delta);
    drawnTick = tick;
    // The objects are made on the first frame the Hud runs (the chip shows from then on, with or without a weather).
    const p = parts ?? (hud.sys.isActive() ? made() : undefined);
    if (!p) return;
    const clock = now();
    // The super banner's high band covers the badge, chip and called line: hide them while it runs (alpha, so the draw caches hold).
    const a = weatherAlpha(hud.registry.get('tte.band') === true, (tagState(arena)?.call ?? '') !== '');
    drawn.alpha = a;
    for (const o of [p.badge, p.label, p.call]) o.setAlpha(a);
    const ar = view.arcade();
    // An empty charge draws no chip: "WEATHER 0%" hung over the arena's top edge and read as a debug box (QA r77). It appears once the charge starts to fill.
    const shown = (ar?.weatherCharge[0] ?? 0) > 0 ? a : 0;
    p.bar.setAlpha(shown);
    p.chip.setAlpha(shown);
    const kind = ar?.weather ?? 0;
    drawSky(p, a, kind !== 0);
    publish(shown > 0, (kind !== 0 && a > 0) || sky.text !== '', p.chip.height);
    drawCharge(p, ar?.weatherCharge[0] ?? 0, clock);
    drawCall(p, clock, a);
    if (kind !== 0) {
      drawWeather(p, kind, clock, ar?.weatherLeft ?? 0);
    } else if (drawn.kind !== 0) {
      p.sky.clear();
      p.fall.clear();
      p.badge.clear();
      p.label.setVisible(false);
      wp.set(0, reduced, 0);
      Object.assign(drawn, { kind: 0, label: '', fill: -1, tint: 0, particles: 0 });
    }
  }

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    hud.events.off('shutdown', off).off('destroy', off);
    states.delete(arena);
    wp.destroy();
    if (parts) for (const o of Object.values(parts) as { destroy: () => void }[]) o.destroy();
    parts = undefined;
  };
  arena.events.on('postupdate', draw);
  for (const s of [arena, hud]) s.events.once('shutdown', off).once('destroy', off);
  // A weather already up when the view mounts (a replay seeking, or a slow chunk) shows at once, with no called line.
  states.set(arena, () => ({
    kind: drawn.kind, label: drawn.label, fill: Math.max(0, drawn.fill), tint: drawn.tint, particles: drawn.particles, emitters: wp.count(),
    charge: Math.max(0, drawn.charge), chargeText: drawn.chargeText, chargeFill: drawn.chargeFill,
    call: parts?.call.visible ? parts.call.text : '', callScale: drawn.scale, alpha: drawn.alpha, skyBadge: sky.text, skyAlpha: sky.alpha,
  }));
  return (events) => {
    tick = view.tick;
    sub = 0;
    if (tick % 50 === 0) {
      const p = prefs();
      reduced = p.reduceMotion;
      highContrast = p.highContrast;
    }
    for (const e of events) {
      if (e.kind === SimEventKind.roundStarted) bannerUntil = Number.POSITIVE_INFINITY;
      else if (e.kind === SimEventKind.fight) bannerUntil = view.tick + FIGHT_BANNER_TICKS;
    }
    fx.consume(events);
    then?.(events);
  };
}
