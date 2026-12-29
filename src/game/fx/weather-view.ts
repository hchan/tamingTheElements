import type Phaser from 'phaser';
import { SimEventKind, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { mountTagView, tagState, type TagFighters } from '../hud/tag-view';
import { BAND_KEY } from '../hud/banner-lanes';
import { FIGHT_BANNER_TICKS } from '../hud/round-announcer';
import { eventsFor, localSideOf, localTwoOf } from '../platform/local-side';
import { mute } from './grim-fx';
import { createWeatherParticles } from './weather-particles-view';
import { hex } from './color-css';
import { createWeatherPaint, makeParts, sizeWeatherTexts, type WeatherParts } from './weather-paint';
import { TICK_MS, WEATHER_COLORS, WEATHER_NAMES, WeatherFx, weatherAlpha } from './weather-fx';
import { onWithdrawn } from '../net/withdrawn';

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
interface WeatherState {
  /** The weather drawn (a `Weather` kind, 0 none), its badge text and time-bar fill (px). */
  readonly kind: number;
  readonly label: string;
  readonly fill: number;
  /** Sky tint alpha and the particles drawn on the last frame. */
  readonly tint: number;
  readonly particles: number;
  /** Emitters of the textured particle layers running (0 with reduced motion or no weather, Eclipse). */
  readonly emitters: number;
  /** The charge chip: the local side's charge (per mille), its text and the bar fill (px). */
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
  fighters?: TagFighters,
): (events: readonly SimEvent[]) => void {
  // The tag-team view (WP-arcade-tag-view, its own chunk) rides on this one: it builds nothing in 1v1.
  then = mountTagView(arena, hud, view, say, prefs, then, fighters);
  const side = localSideOf(arena), localTwo = localTwoOf(arena);
  const flags = { reduced: prefs().reduceMotion, highContrast: prefs().highContrast };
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
  /** The grim textured particle layers (weather-particles-view.ts), on top of the Graphics streaks and grains below. */
  const wp = createWeatherParticles(arena);
  const paint = createWeatherPaint(arena, hud, wp, say, flags);
  const { drawn, sky, publish } = paint;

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
        // A round reset ends a weather whose line may still wait behind the round banners.
        parts?.call.setVisible(false);
      },
      uncall(): void {
        // A weather that stays up after the cast is taken back keeps its full tint.
        startedAt = Number.NEGATIVE_INFINITY;
        parts?.call.setVisible(false);
      },
      say,
    },
    () => prefs().reduceMotion,
    localTwo,
  );

  function draw(_time: number, delta: number): void {
    if (drawnTick !== tick) sub = 0;
    else sub = Math.min(TICK_MS - 1, sub + delta);
    drawnTick = tick;
    // The objects are made on the first frame the Hud runs (the chip shows from then on, with or without a weather).
    const p = parts ?? (hud.sys.isActive() ? made() : undefined);
    if (!p) return;
    const clock = now();
    // New word sizes (first frame, resize, full screen): the plates under them repaint.
    if (sizeWeatherTexts(p, hud)) Object.assign(drawn, { charge: -1, fill: -1 });
    // The super banner's high band covers the badge, chip and called line: hide them while it runs (alpha, so the draw caches hold).
    const a = weatherAlpha(hud.registry.get(BAND_KEY) === true, (tagState(arena)?.call ?? '') !== '');
    drawn.alpha = a;
    for (const o of [p.badge, p.label, p.call]) o.setAlpha(a);
    const ar = view.arcade();
    // An empty charge draws no chip: "WEATHER 0%" hung over the arena's top edge and read as a debug box (QA r77). It appears once the charge starts to fill.
    // Two players: each action bar has its own Weather box, so the one-player chip stays off.
    const shown = !localTwo && (ar?.weatherCharge[side] ?? 0) > 0 ? a : 0;
    p.bar.setAlpha(shown);
    p.chip.setAlpha(shown);
    const kind = ar?.weather ?? 0;
    paint.drawSky(p, a, kind !== 0);
    publish(shown > 0, (kind !== 0 && a > 0) || sky.text !== '', p.chip.height);
    paint.drawCharge(p, ar?.weatherCharge[side] ?? 0, clock);
    paint.drawCall(p, clock, a, Math.max(callFrom, bannerUntil), callReduced);
    if (kind !== 0) {
      paint.drawWeather(p, kind, clock, ar?.weatherLeft ?? 0, startedAt, sub);
    } else if (drawn.kind !== 0) {
      p.sky.clear();
      p.fall.clear();
      p.badge.clear();
      p.label.setVisible(false);
      wp.set(0, flags.reduced, 0);
      Object.assign(drawn, { kind: 0, label: '', fill: -1, tint: 0, particles: 0 });
    }
  }

  const offWithdrawn = onWithdrawn(arena, (gone) => { fx.withdraw(gone); });
  const off = (): void => {
    offWithdrawn();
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
      flags.reduced = p.reduceMotion;
      flags.highContrast = p.highContrast;
    }
    for (const e of events) {
      if (e.kind === SimEventKind.roundStarted) bannerUntil = Number.POSITIVE_INFINITY;
      else if (e.kind === SimEventKind.fight) bannerUntil = view.tick + FIGHT_BANNER_TICKS;
    }
    fx.consume(eventsFor(events, side)); // "You" called it, or the enemy did
    then?.(events);
  };
}
