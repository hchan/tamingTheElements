import type Phaser from 'phaser';
import { SimEventKind, type RenderView, type SimEvent } from '@core/index';
import { LOGICAL_WIDTH, phoneBoost, resolutionOf } from '../boot/viewport';
import { localSideOf, localTwoOf, teamFor } from '../platform/local-side';
import { HUD_FONT } from './hud-ctx';
import { HUD_INK_CSS } from './hud-math';
import { BANNER_BONE } from './round-cards';
import { RESULT_UP_KEY } from './banner-lanes';
import {
  HealthLedger, RESULT_TICKS, ResultTally, healthPct, resultCard, type ResultCard, type Tone,
} from './round-result';

/**
 * Phaser side of the round and match result card (round-result.ts holds the rules): a dark slab under the banner with
 * YOU WIN / YOU LOSE / DRAW in ash serif, how the round ended, the score and a few lines of what happened. Mounted by
 * `round-view.ts` (the same lazy chunk), drawn in the Hud scene so the Arena camera never moves it. Its five objects are
 * made on the first result and reused; it listens to the Hud `update` event only while it exists. Times are view ticks,
 * so the card holds while the sim is paused. Reduced motion: no slide, no fade (it appears and disappears).
 */

const DEPTH = 108;
/** Under the banner's "K.O." (y 304) and its "YOU WIN ROUND n" line (y 346), clear of the centre pad label above them. */
const SLAB_Y = 392;
const SLAB_W = 440;
/** Room left beside the widest stat line. */
const BODY_PAD = 32;
const SLAB_H = 228;
/**
 * Phone card (qa-r27: the full slab covered both fighters at 844x390): a short slab in the free band between the weather label and the
 * banner's "K.O." line, with the kicker, the title and the headline only (the detail lines stay in the live region).
 */
const COMPACT_Y = 214;
const COMPACT_H = 116;
/** `phoneBoost(hud, 2, 1100)` at or above this is a phone (a drawn width under about 730 CSS px). */
const COMPACT_BOOST = 1.5;
const FADE_IN_TICKS = 10;
const FADE_OUT_TICKS = 12;
const SLIDE_PX = 14;
const HOLD = Number.MAX_SAFE_INTEGER;

const BONE = BANNER_BONE;

/** Desaturated per tone: ash gold, dried blood, plain ash. */
const ACCENT: Readonly<Record<Tone, { hex: number; css: string }>> = {
  win: { hex: 0xc9a455, css: '#f2dc93' },
  lose: { hex: 0x8c4237, css: '#ee9484' },
  draw: { hex: 0x9a9588, css: BONE },
};

export interface ResultState {
  readonly visible: boolean;
  readonly tone: Tone | '';
  readonly kicker: string;
  readonly title: string;
  readonly headline: string;
  readonly lines: readonly string[];
  /** The card is up and names the result itself, so the round banner's duplicate K.O. steps aside (every size; the short phone card is `short`). */
  readonly compact: boolean;
  /** The short phone layout is the one in use. */
  readonly short: boolean;
  /** How strongly the card is drawn now: 1 is full strength, 0 is hidden. */
  readonly alpha: number;
}

interface ResultView {
  /** Feeds the tick's events; call it before the announcer so `detail` is ready when `roundEnded` reaches it. */
  consume(events: readonly SimEvent[]): void;
  /** Takes back the counts of shown events an online rollback removed. */
  withdraw(gone: readonly SimEvent[]): void;
  /** The summary of the round just ended, for the live region ('' before the first). */
  detail(): string;
  state(): ResultState;
}

/** What the slab shows and when: the card and its window in view ticks. */
interface CardWindow {
  readonly card: ResultCard | undefined;
  readonly from: number;
  readonly until: number;
  readonly reduced: boolean;
}

/** The slab's five Phaser objects (made on the first card, reused), their layout and per-frame fade and slide. */
function mountSlab(hud: Phaser.Scene, view: RenderView, current: () => CardWindow): { ensure: () => void; draw: () => void; compact: () => boolean; alpha: () => number; destroy: () => void } {
  let parts: { bg: Phaser.GameObjects.Graphics; kicker: Phaser.GameObjects.Text; title: Phaser.GameObjects.Text; head: Phaser.GameObjects.Text; body: Phaser.GameObjects.Text } | undefined;
  let shown: ResultCard | undefined;
  let compact = false;
  let alpha = 0;
  /** Slab top and the y offsets of the four texts, for the layout in use. */
  const place = (): { y: number; h: number; kicker: number; title: number; head: number; body: number } =>
    compact
      ? { y: COMPACT_Y, h: COMPACT_H, kicker: 4, title: 18, head: 64, body: 90 }
      : { y: SLAB_Y, h: SLAB_H, kicker: 16, title: 38, head: 98, body: 130 };

  const text = (size: number, style: string, color: string, spacing = 0): Phaser.GameObjects.Text =>
    hud.add
      .text(LOGICAL_WIDTH / 2, SLAB_Y, '', {
        fontFamily: HUD_FONT, fontSize: `${String(size)}px`, fontStyle: style, color, stroke: HUD_INK_CSS,
        strokeThickness: size > 30 ? 7 : 3, align: 'center', lineSpacing: spacing, resolution: resolutionOf(hud),
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH);

  function create(): void {
    parts = {
      bg: hud.add.graphics().setDepth(DEPTH),
      kicker: text(18, 'normal', BONE),
      title: text(46, 'bold', BONE),
      head: text(18, 'normal', BONE),
      body: text(17, 'normal', BONE, 6),
    };
  }

  /** Lays the card out in the objects (once per new card). */
  function layout(c: ResultCard): void {
    if (!parts) return;
    const a = ACCENT[c.tone];
    const x = LOGICAL_WIDTH / 2;
    compact = phoneBoost(hud, 2, 1100) >= COMPACT_BOOST;
    const p = place();
    parts.kicker.setText(c.kicker).setColor(BONE);
    parts.title.setText(c.title).setColor(a.css);
    parts.head.setText(c.headline).setColor(BONE);
    // Phone: the two headline stats on one small line (health left, damage), the rest stays in the live region.
    parts.body.setFontSize(compact ? 14 : 17).setText(compact ? c.lines.slice(0, 2).join('    '): c.lines.join('\n')).setColor(BONE);
    // The action bar titles sit just under the slab: a fourth line at the usual spacing ends below it, behind them.
    parts.body.setLineSpacing(c.lines.length > 3 ? 0 : 6);
    // Two players' numbers side by side are wider than one's: the slab grows to hold them.
    const w = Math.max(SLAB_W, (parts.body.width || 0) + BODY_PAD);
    parts.bg.clear().fillStyle(0x0c0a08, 0.88).fillRect(x - w / 2, 0, w, p.h)
      .lineStyle(2, 0x3a352c, 1).strokeRect(x - w / 2, 0, w, p.h)
      .fillStyle(a.hex, 1).fillRect(x - w / 2, 0, w, 5);
  }

  function draw(): void {
    const { card, from, until, reduced } = current();
    if (!parts) return;
    const tick = view.tick;
    const on = card !== undefined && tick >= from && tick < until;
    if (card && card !== shown) {
      shown = card;
      layout(card);
    }
    for (const o of Object.values(parts)) o.setVisible(on);
    hud.registry.set(RESULT_UP_KEY, on);
    alpha = 0;
    if (!on) return;
    // The match card (held) comes with the sim's last tick: a fade counted in ticks would stop part-way, so it shows at once.
    const fadeIn = until === HOLD ? 1 : Math.min(1, (tick - from + 1) / FADE_IN_TICKS);
    const k = reduced ? 1 : Math.max(0, Math.min(fadeIn, (until - tick) / FADE_OUT_TICKS));
    const slide = reduced ? 0 : Math.round((1 - fadeIn) * SLIDE_PX);
    for (const o of Object.values(parts)) o.setAlpha(k);
    alpha = k;
    const p = place();
    parts.bg.setY(p.y + slide);
    parts.kicker.setY(p.y + p.kicker + slide);
    parts.title.setY(p.y + p.title + slide);
    parts.head.setY(p.y + p.head + slide);
    parts.body.setY(p.y + p.body + slide);
  }

  const destroy = (): void => {
    if (parts) {
      for (const o of Object.values(parts)) o.destroy();
      hud.registry.set(RESULT_UP_KEY, false);
    }
    parts = undefined;
    shown = undefined;
  };
  return { ensure: () => { if (!parts) create(); }, draw, compact: () => compact, alpha: () => alpha, destroy };
}

/** The local side's fighters' health, for the result card's health percentage. */
function rosterOf(view: RenderView, side: 0 | 1): { hp: number; maxHp: number }[] {
  const mine: { hp: number; maxHp: number }[] = [];
  view.forEachCharacter((c) => {
    if (c.team === side) mine.push({ hp: c.hp, maxHp: c.maxHp });
  });
  return mine;
}

export function mountResultView(
  hud: Phaser.Scene,
  view: RenderView,
  prefs: () => { readonly reduceMotion: boolean },
): { result: ResultView; destroy: () => void } {
  const magic = (): boolean => view.magicCleanse !== undefined;
  const tally = new ResultTally(magic);
  const team: number[] = [];
  const teamOf = (id: number): number => team[id] ?? -1;
  // What each fighter had before the coming tick: the damage counted is capped at it.
  const health = new HealthLedger();
  const noteHealth = (): void => {
    view.forEachCharacter((c) => { health.note(c.id, c.hp); });
  };
  noteHealth();
  let card: ResultCard | undefined;
  let from = 0;
  let until = 0;
  let reduced = false;
  let lastDetail = '';
  const slab = mountSlab(hud, view, () => ({ card, from, until, reduced }));
  const draw = slab.draw;

  function start(c: ResultCard, tick: number, ticks: number): void {
    slab.ensure();
    card = c;
    from = tick;
    until = ticks === HOLD ? HOLD : tick + ticks;
    reduced = prefs().reduceMotion;
  }

  const side = localSideOf(hud);
  const localTwo = localTwoOf(hud);
  const roster = (): { hp: number; maxHp: number }[] => rosterOf(view, side);
  // Two players at one screen: Player 2's numbers are counted too (`side` is then Player 1's, 0).
  const second = localTwo ? new ResultTally(magic, 1) : undefined;
  const player2 = (of: 'round' | 'match'): { healthPct: number; tally: ResultTally['round'] } | undefined =>
    second && { healthPct: healthPct(rosterOf(view, 1)), tally: second[of] };

  const result: ResultView = {
    consume(events): void {
      if (events.length === 0) {
        noteHealth();
        return;
      }
      team.length = 0;
      view.forEachCharacter((c) => {
        team[c.id] = teamFor(c.team, side); // the events arrive already told from the local side
      });
      const counted = health.capped(events);
      noteHealth();
      for (const e of counted) {
        tally.consume(e, teamOf, counted);
        second?.consume(e, teamOf, counted);
        if (e.kind === SimEventKind.roundEnded) {
          const c = resultCard({
            round: view.arcade()?.round ?? 0, winner: e['winner'] ?? -1, won: [e['won0'] ?? 0, e['won1'] ?? 0],
            how: tally.how, perfect: tally.perfect, healthPct: healthPct(roster()), tally: tally.round, player2: player2('round'),
          });
          lastDetail = c.detail;
          start(c, e.tick, RESULT_TICKS);
        } else if (e.kind === SimEventKind.matchEnded) {
          start(resultCard({
            round: 0, winner: e['winner'] ?? -1, won: [e['won0'] ?? 0, e['won1'] ?? 0], how: tally.how,
            perfect: tally.perfect, healthPct: healthPct(roster()), tally: tally.match, player2: player2('match'),
          }), e.tick, HOLD);
        } else if (e.kind === SimEventKind.roundStarted && card && until === HOLD) {
          // a new match on the same scene: drop the old match card
          card = undefined;
        }
      }
    },
    withdraw(gone): void {
      for (const e of gone) {
        tally.withdraw(e, teamOf);
        second?.withdraw(e, teamOf);
      }
    },
    detail: () => lastDetail,
    state(): ResultState {
      draw();
      const on = card !== undefined && view.tick >= from && view.tick < until;
      return { visible: on, tone: card?.tone ?? '', kicker: card?.kicker ?? '', title: card?.title ?? '', headline: card?.headline ?? '', lines: card?.lines ?? [], compact: on, short: on && slab.compact(), alpha: on ? slab.alpha() : 0 };
    },
  };

  hud.events.on('update', draw);
  const destroy = (): void => {
    hud.events.off('update', draw);
    slab.destroy();
    card = undefined;
  };
  return { result, destroy };
}
