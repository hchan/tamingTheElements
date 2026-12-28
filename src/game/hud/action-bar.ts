import { clamp01 } from '../views/pose-math';
import type Phaser from 'phaser';
import type { Command, RenderActionBar, RenderArcade } from '@core/index';
import { CAPTURE_HEALTH_FRACTION, Cmd, GUARD_MAX, SwapBlock, METER_BAR, RUN_AWAY_NAME, RUN_TICKS, RUN_TOWARDS_NAME, WEATHER_CHARGE_FULL } from '@core/index';
import { LOGICAL_WIDTH as LOGICAL_W } from '../boot/viewport';
import { ACTION_COMMAND } from '../input/key-map';
import { gradeRgba } from '../fx/grim-fx';
import { CLEANSE_COOLDOWN } from './cleanse-clock';
import { elementalShown } from '../platform/cleanse-info';
import { abilityShortOfSprite, REAL_TRAP_FLAGS, signatureTrap, type SignatureTrapFlags } from './kit-names';
import { ceilSecs, stunWord } from './stun-secs';
import { fillPercent } from './meter-math';
import { RUN_BREAK_NOTE, runBreakReady } from './run-break';
import { SNAG_SPRITE, type ActionSlot, type TouchName } from './action-bar-types';
import { elementalNote, trapNote, trapStock, trapElement } from './action-bar-tips';
import { CLEANSE_ORBS, elementalOrbs, needsOrbsNote } from './magic-orbs';

import type { SlotKind } from './action-bar-types';
export { type ActionSlot, type SlotKind, type TouchName } from './action-bar-types';
export * from './action-bar-tips';
export * from './action-bar-strike';
export { COOLDOWN_ALPHA, READY_FLASH_MS, READY_FLASH_COLOR, READY_FLASH_ALPHA, cooldownSweep, cooldownLook, type CooldownLook } from './action-bar-cooldown';

/**
 * Action bar (legacy `actionbar.js`): primary, secondary, capture (chapter 2+) and swap slots along the
 * bottom edge, with a clockwise cooldown sweep (legacy `HUDHelper.drawCooldown`). In Arcade the same bar also carries every other
 * action (Tag, Charge, Weather, Dash, Guard, Super, Trap, Element, Cleanse): one kind of box, all on the left, each with an icon, its key in the
 * corner and the one shared cooldown look (`cooldownLook`); the DOM touch buttons are transparent overlays on those boxes
 * (`touch-overlay.ts`), so there is nothing on the right. Everything except
 * `ActionBarView` is pure. View-only: a mouse click maps to the same Command bit as the matching key
 * and goes to the caller's sink; the bar never touches the sim.
 */
import {
  LOGICAL_HEIGHT, ACTION_BAR_HEIGHT, TOP_BORDER, SLOT_BORDER, SLOT_SIDE, BAR_Y, COOLDOWN_COLOR, CAPTURE_READY_COLOR, ICON_PAD, ICON_FRAME, TRAP_LABEL, ELEMENTAL_LABEL, CLEANSE_LABEL,
  DEFAULT_KEY_LABELS, SWAP_CMDS, ABILITY_CMDS, ACTION_ICON, ACTION_SHEET, SHEET_CELL, SHEET_COLS, ELEMENT_TINT, KIND_TINT, fitIcon, labelsFromBindings, elementIcon, readyEdge, fitTextScale,
  slotParts, cooldownProgress, type KeyLabels,
} from './action-bar-layout';
export {
  LOGICAL_HEIGHT, ACTION_BAR_HEIGHT, TOP_BORDER, SLOT_SIDE, BAR_Y, COOLDOWN_COLOR, CAPTURE_READY_COLOR, ICON_PAD, ICON_FRAME, TRAP_LABEL, ELEMENTAL_LABEL,
  DEFAULT_KEY_LABELS, ACTION_ICON, ACTION_SHEET, SHEET_CELL, SHEET_COLS, ELEMENT_TINT, KIND_TINT, fitIcon, labelsFromBindings, elementIcon, readyEdge, fitTextScale,
  slotParts, cooldownProgress, type KeyLabels,
};


/**
 * The grim-graded copy of an icon sheet (desaturated, darker, grained: the baked-sprite grade), made once per texture on a canvas and
 * cached in the texture manager. Falls back to the original key where there is no canvas (tests, odd sources), so icons always show.
 */
export function gradedTexture(scene: Phaser.Scene, key: string): string {
  const gk = `${key}~grim`;
  if (scene.textures.exists(gk)) return gk;
  try {
    const src = scene.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number };
    if (typeof document === 'undefined' || !(src.width > 0)) return key;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext('2d');
    if (!ctx) return key;
    ctx.drawImage(src, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height);
    gradeRgba(data.data);
    ctx.putImageData(data, 0, 0);
    scene.textures.addCanvas(gk, c);
    return gk;
  } catch {
    return key;
  }
}

/** Left edge of slot `i` (legacy `slotBorderWidth / 2 + i * slotSideLength`). */
export function slotX(i: number): number {
  return SLOT_BORDER / 2 + i * SLOT_SIDE;
}

/** The most boxes the bar ever holds (primary, secondary, three swaps, charge, weather, dash, guard, super, trap, elemental, cleanse, run): sizes the Player 2 lift. */
export const MAX_SLOTS = 15;
/** Smallest a box may be on screen in CSS px (a finger). */
export const MIN_TOUCH_PX = 48;

/** A box's side in logical px: the legacy side, or larger when the window is so small that it would drop under MIN_TOUCH_PX on screen (`k` = CSS px per logical px). */
export function slotSide(k?: number): number {
  return k === undefined || !(k > 0) ? SLOT_SIDE : Math.max(SLOT_SIDE, Math.ceil(MIN_TOUCH_PX / k));
}

/**
 * Where box `i` goes: left to right from the left edge, wrapping to a further row ABOVE the first when a row is full (never to the
 * right). Row 0 sits in the legacy bar position, pushed up only when a big box would run off the bottom.
 */
export function slotLayout(i: number, k?: number): { x: number; y: number; size: number; row: number } {
  const size = slotSide(k);
  const perRow = Math.max(1, Math.floor(LOGICAL_W / size));
  const row = Math.floor(i / perRow);
  const y0 = Math.min(BAR_Y + SLOT_BORDER / 2, LOGICAL_HEIGHT - size - 1);
  return { x: SLOT_BORDER / 2 + (i % perRow) * size, y: y0 - row * size, size, row };
}

/** Top edge (logical px) of the bar's panel when it holds `n` boxes. */
export function barTop(n: number, k?: number): number {
  const size = slotSide(k);
  const rows = Math.max(1, Math.ceil((Math.max(1, n) * size) / LOGICAL_W));
  return Math.min(BAR_Y, LOGICAL_HEIGHT - size - 1) - (rows - 1) * size;
}

const PUNCTUATION: Readonly<Record<string, string>> = { Semicolon: ';', Period: '.', Comma: ',', Slash: '/', Quote: "'", Minus: '-', Equal: '=' };

/** The key labels of a binding set for the small mirror slots: punctuation keys as their symbol (a word would not fit). */
export function shortLabels(labels: KeyLabels): KeyLabels {
  return Object.fromEntries(Object.entries(labels).map(([k, v]) => [k, PUNCTUATION[v] ?? v]));
}

/** Mirror readout (Player 2 in local Versus): small slots, left-aligned in a row just above the main bar. */
export const MIRROR_SIDE = 52;
const MIRROR_GAP = 3;
const MIRROR_MARGIN = 6;
export const MIRROR_Y = BAR_Y - MIRROR_SIDE - 6;

/**
 * Re-lay the slots of a bar as the small mirrored readout, left-aligned from the margin along `y` (default: just above the main bar;
 * read-only: its cooldown sweeps, key labels and notes stay; clicks and touch overlays do not apply). Pure, for tests.
 */
export function mirrorSlots(slots: readonly ActionSlot[], y = MIRROR_Y): ActionSlot[] {
  return slots.map((s, i) => ({ ...s, x: MIRROR_MARGIN + i * (MIRROR_SIDE + MIRROR_GAP), y, size: MIRROR_SIDE, touch: '' as const, cmd: 0 }));
}

/** Grouped-bar prototype (`bar-groups.ts`): the group a box belongs to, a group's title strip and the re-laid bar. */
export type BarGroup = 'hero' | 'common' | 'team';
export interface GroupHeader {
  readonly group: BarGroup;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  /** Width of the group's boxes in this row. */
  readonly w: number;
}
export interface GroupedBar {
  readonly slots: ActionSlot[];
  readonly headers: GroupHeader[];
  /** Top edge of the panel. */
  readonly top: number;
}

/** Arcade read-outs of one team's bar. */
export interface ArcadeBar {
  /** Hyper meter 0..METER_BAR, weather charge 0..WEATHER_CHARGE_FULL, guard meter 0..GUARD_MAX and whether the guard is up. */
  readonly meter: number;
  readonly weatherCharge: number;
  readonly guard: number;
  readonly guarding: boolean;
  /** Game ticks until Dash / Charge are ready (0: now); chargeIn -1 for a ranged hero, which has none. */
  readonly dashIn: number;
  readonly chargeIn: number;
  /** Game ticks until the common Cleanse is ready (0: now), counted by the view from `cleanse` events (`cleanse-clock.ts`). */
  readonly cleanseIn: number;
  /** The length of that cooldown when it is not the full `CLEANSE_COOLDOWN` (the magic lock). */
  readonly cleanseTicks?: number;
  /** Keep the Charge box for a ranged active hero (the team has a melee hero, so its touch button exists): shown disabled. */
  readonly keepCharge: boolean;
  /** Why the Tag slots cannot be used right now ('WAIT', 'STUN'), when the view can tell (WP-HC1); absent when they can. */
  readonly swapBlock?: string;
  /** Why Run, Dash and Charge are refused right now ('rooted', 'stunned'), when the view can tell (QA r110); absent when nothing blocks them. */
  readonly runBlock?: RunBlock;
  /** Set while the active hero is stunned and a Run press would break free (`run-break.ts`). */
  readonly runBreak?: true;
  /** Game ticks of stun left on the active hero (QA r119); absent when not stunned. */
  readonly stunTicks?: number;
  /** The active hero's id (for its signature trap name); absent when the view does not know it, which keeps the element's trap name. */
  readonly hero?: string;
  /** The team's magic pool; absent while magic is off (nothing dims and no "Needs N orbs" note shows). */
  readonly magic?: number;
}

/** Why a Run, Dash or Charge press does nothing besides its cooldown: a Snag root or a stun. */
type RunBlock = 'rooted' | 'stunned';
/** The short words a tile shows while a block holds (never colour alone: the tile is also shaded). */
const blockNote = (what: 'run' | 'dash' | 'charge', block: RunBlock): string => `Can't ${what}: ${block}`;

/** Reads one team's `ArcadeBar` off the render view's Arcade read-outs (a team with no active hero reads as full and idle). */
export function arcadeBarOf(ar: RenderArcade, team: 0 | 1, keepCharge: boolean, cleanseIn: (id: number) => number = () => 0, magicShown = false, cleanseTotal: (id: number) => number = () => CLEANSE_COOLDOWN): ArcadeBar {
  const id = ar.active(team);
  const cleanseTicks = id < 0 ? CLEANSE_COOLDOWN : cleanseTotal(id);
  // The sim's `swapAllowed`: WAIT outside the fight, `STUN 0.6s` while hit-stunned, ASSIST while a called partner is out; frozen and busy show no word (swap-notice.ts).
  const bits = ar.swapBlock(team);
  const swapBlock = (bits & SwapBlock.wait) !== 0 ? 'WAIT' : (bits & SwapBlock.stun) !== 0 ? stunWord('STUN', id >= 0 ? ar.stunLeft(id) : 0) : (bits & SwapBlock.assisting) !== 0 ? 'ASSIST' : undefined;
  return {
    ...(swapBlock !== undefined ? { swapBlock } : {}),
    ...(id >= 0 && ar.stunned(id) ? { runBlock: 'stunned' as const } : id >= 0 && ar.rooted(id) ? { runBlock: 'rooted' as const } : {}),
    ...(id >= 0 && ar.stunned(id) ? { stunTicks: ar.stunLeft(id) } : {}),
    ...(id >= 0 && ar.stunned(id) && runBreakReady(ar, id) ? { runBreak: true as const } : {}),
    meter: ar.meter[team],
    weatherCharge: ar.weatherCharge[team],
    guard: id < 0 ? GUARD_MAX : ar.guard(id),
    guarding: id >= 0 && ar.guarding(id),
    dashIn: id < 0 ? 0 : ar.dashIn(id),
    chargeIn: id < 0 ? -1 : ar.chargeIn(id),
    cleanseIn: id < 0 ? 0 : cleanseIn(id),
    ...(cleanseTicks !== CLEANSE_COOLDOWN ? { cleanseTicks } : {}),
    keepCharge,
    ...(magicShown ? { magic: ar.magic[team] } : {}),
    ...(id >= 0 ? { hero: ar.heroId(id) } : {}),
  };
}

/** Ticks a Dash and a melee Charge take to come back (`DASH_COOLDOWN_TICKS`, `CHARGE_COOLDOWN_TICKS` in core data; pinned by a test). */
export const DASH_COOLDOWN = 30;
export const CHARGE_COOLDOWN = 300;

/** Words for a filling meter: the name when full, else the name and its percent. */
function fillNote(name: string, v: number, full: number): string {
  return v >= full ? name : `${name} ${String(fillPercent(v, full))}%`;
}
/** Words for a cooldown in game ticks: the name when ready, else the name and whole seconds left. */
function leftNote(name: string, left: number): string {
  return left > 0 ? `${name} ${String(ceilSecs(left))}s` : name;
}

/** An ability box's words: its short own name, with whole seconds left while cooling (never colour alone); {} when the sprite is unknown. */
export function abilityNote(sprite: string, tick: number, readyTick: number): { note?: string } {
  const n = abilityShortOfSprite(sprite);
  return n === undefined ? {} : { note: leftNote(n, readyTick - tick) };
}

type SlotInit = Omit<ActionSlot, 'x' | 'y' | 'size' | 'label' | 'note' | 'icon' | 'touch'> & { note?: string; icon?: number; touch?: TouchName };

/**
 * The Arcade boxes after the swaps: Charge, Weather, Dash, Guard, Super (each a box and its key-label id).
 * Cmd 0: the transparent touch overlay holds the key, so a canvas click does nothing on these boxes.
 * Charge is always present, dimmed when this hero has no Charge (ranged), so the other slots never shift between heroes or after a Tag.
 */
export function arcadeMeterSlots(arcade: ArcadeBar): [SlotInit, number][] {
  const none = arcade.chargeIn < 0;
  const block = arcade.runBlock; // the sim starts no Dash and no Charge while rooted or stunned either
  return [
    [{
      kind: 'charge', cmd: 0, sprite: '', icon: ACTION_ICON.charge, touch: 'Charge', highlight: false, disabled: none || block !== undefined,
      progress: none || arcade.chargeIn === 0 ? 1 : clamp01(1 - arcade.chargeIn / CHARGE_COOLDOWN),
      note: none ? 'Melee' : block !== undefined ? blockNote('charge', block) : leftNote('Charge', arcade.chargeIn),
    }, ACTION_COMMAND.charge],
    [{
      kind: 'weather', cmd: 0, sprite: '', icon: ACTION_ICON.weather, touch: 'Weather', highlight: false, disabled: false,
      progress: clamp01(arcade.weatherCharge / WEATHER_CHARGE_FULL), note: fillNote('Weather', arcade.weatherCharge, WEATHER_CHARGE_FULL),
    }, ACTION_COMMAND.weather],
    [{
      kind: 'dash', cmd: 0, sprite: '', icon: ACTION_ICON.dash, touch: 'Dash', highlight: false, disabled: block !== undefined,
      progress: arcade.dashIn <= 0 ? 1 : clamp01(1 - arcade.dashIn / DASH_COOLDOWN), note: block !== undefined ? blockNote('dash', block) : leftNote('Dash', arcade.dashIn),
    }, ACTION_COMMAND.dash],
    [{
      kind: 'guard', cmd: 0, sprite: '', icon: ACTION_ICON.guard, touch: 'Guard', highlight: arcade.guarding, disabled: false,
      progress: clamp01(arcade.guard / GUARD_MAX), note: arcade.guarding ? 'Guard on' : fillNote('Guard', arcade.guard, GUARD_MAX),
    }, ACTION_COMMAND.guard],
    [{
      kind: 'super', cmd: 0, sprite: '', icon: ACTION_ICON.super, touch: 'Super', highlight: false, disabled: false,
      progress: clamp01(arcade.meter / METER_BAR), note: fillNote('Super', arcade.meter, METER_BAR),
    }, ACTION_COMMAND.super],
  ];
}

/**
 * Every box of a bar, left to right: primary, secondary, Snag, the other heroes (Tag), then in Arcade (`arcade` given) Charge, Weather,
 * Dash, Guard and Super, then Trap and Element. `k` (CSS px per logical px) lets small windows grow the boxes to a finger's size.
 */
export function buildSlots(bar: RenderActionBar, labels: KeyLabels = DEFAULT_KEY_LABELS, arcade?: ArcadeBar, k?: number, trapFlags: SignatureTrapFlags = REAL_TRAP_FLAGS): ActionSlot[] {
  const out: ActionSlot[] = [];
  const kk = arcade ? k : undefined;
  const add = (s: SlotInit, at: number = s.cmd, also?: string): void => {
    const lay = slotLayout(out.length, kk);
    const own = labels[at] ?? '';
    out.push({ note: '', icon: -1, touch: '', ...s, x: lay.x, y: lay.y, size: lay.size, label: also !== undefined && also !== '' && also !== own ? `${own} ${also}`.trim() : own });
  };
  bar.abilities.forEach((a, i) => {
    const cmd = ABILITY_CMDS[i];
    if (cmd === undefined) return;
    // In Arcade the Snag box also answers to C: its keycap reads "1 C" (own key, then C), so the rope has a visible home on the bar.
    const snagC = arcade && a.sprite === SNAG_SPRITE ? labels[Cmd.capture] : undefined;
    add({
      kind: 'ability', cmd, sprite: a.sprite, highlight: false, disabled: false,
      // The rope-throw slot (Treenoc, Wispera, Curomo, Echo) is named in words, never just "Special".
      ...(a.sprite === SNAG_SPRITE ? { note: 'Snag' } : arcade ? abilityNote(a.sprite, bar.tick, a.readyTick) : {}),
      progress: cooldownProgress(bar.tick, a.readyTick, a.cooldownTicks),
    }, cmd, snagC);
  });
  if (bar.capture) {
    const c = bar.capture;
    const progress = cooldownProgress(bar.tick, c.readyTick, c.cooldownTicks);
    add({
      kind: 'capture', cmd: Cmd.capture, sprite: c.sprite, progress,
      highlight: c.capturable && progress >= 1, disabled: !c.capturable,
    });
  }
  const swapProgress = cooldownProgress(bar.tick, bar.swapReadyTick, bar.swapCooldownTicks);
  bar.swaps.forEach((w, i) => {
    const cmd = SWAP_CMDS[i];
    // Arcade (it has the Trap slot) has no fourth swap: bit 10 is the elemental ability there.
    if (cmd === undefined || (bar.trap !== undefined && cmd === Cmd.swap4)) return;
    const block = arcade && !w.dead ? arcade.swapBlock : undefined;
    add({
      kind: 'swap', cmd, sprite: w.sprite, highlight: false, disabled: w.dead || block !== undefined,
      progress: w.dead ? 1 : swapProgress, icon: ACTION_ICON.tag, touch: arcade ? (i === 0 ? 'Tag' : i === 1 ? 'Tag2' : '') : '',
      note: block ?? (arcade && !w.dead ? leftNote('Tag', Math.max(0, bar.swapReadyTick - bar.tick)) : ''),
    });
  });
  if (arcade) for (const [s, at] of arcadeMeterSlots(arcade)) add(s, at);
  if (bar.trap) {
    const t = bar.trap;
    // On the Arcade bar the trap wears its own name (Fire Bomb, Puddle, Spike, Gust: the hero's element) and that element's edge colour.
    const el = arcade ? trapElement(bar.elemental?.kind) : undefined;
    const sig = arcade?.hero === undefined ? undefined : signatureTrap(arcade.hero, trapFlags);
    const stock = trapStock(t, arcade?.hero, el, trapFlags);
    add({
      // Greyed once it is off cooldown and the team's traps fill the cap: the press would be refused (the sim spends nothing).
      kind: 'trap', cmd: Cmd.trap, sprite: '', icon: ACTION_ICON.trap, touch: arcade ? 'Trap' : '', highlight: false, disabled: bar.tick >= t.readyTick && stock.count >= stock.max,
      ...(el !== undefined ? { element: el } : {}),
      ...(sig !== undefined ? { trapName: sig.name, trapText: sig.effect } : {}),
      progress: cooldownProgress(bar.tick, t.readyTick, t.cooldownTicks),
      note: trapNote(bar.tick, { ...t, max: stock.max }, stock.short),
    }, TRAP_LABEL);
  }
  if (bar.elemental) {
    const e = bar.elemental;
    // A locked spell shows its countdown (or "on"); the orb need only once it could be cast.
    const locked = bar.tick < e.readyTick || bar.tick < e.activeUntil;
    const need = arcade?.magic === undefined || locked ? undefined : needsOrbsNote(elementalOrbs(e.kind), arcade.magic);
    add({
      kind: 'elemental', cmd: Cmd.elemental, sprite: '', icon: elementIcon(e.kind), touch: arcade ? 'Element' : '', highlight: bar.tick < e.activeUntil,
      disabled: need !== undefined, element: e.kind, progress: cooldownProgress(bar.tick, e.readyTick, e.cooldownTicks), note: need ?? elementalNote(bar.tick, { ...e, name: elementalShown(e.name) }),
    }, ELEMENTAL_LABEL);
  }
  if (arcade) for (const [s, at] of arcadeTailSlots(arcade, bar)) add(s, at);
  return arcade ? centreRows(keyOrder(out, kk)) : out;
}

/** Arcade bar order, left to right, so the number-key labels ascend: 1, 2, C, then Trap 3, Weather 4, Super 5, Guard 6, Dash 7, Charge 8, Tag 9, Tag2 0, Element -, Cleanse =, Run `. */
const KEY_ORDER: readonly SlotKind[] = ['ability', 'capture', 'trap', 'weather', 'super', 'guard', 'dash', 'charge', 'swap', 'elemental', 'cleanse', 'run'];

/** The slots re-sorted by KEY_ORDER (stable: the swaps keep their order) and laid out again in that order. */
export function keyOrder(slots: ActionSlot[], k?: number): ActionSlot[] {
  const rank = (s: ActionSlot): number => KEY_ORDER.indexOf(s.kind);
  return slots
    .map((s, i) => ({ s, i }))
    .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
    .map(({ s }, i) => {
      const { x, y, size } = slotLayout(i, k);
      return { ...s, x, y, size };
    });
}

/** The Arcade boxes after Trap and Element: the common Cleanse, then Run (when the hero has it). Each is a box and its key-label id. */
export function arcadeTailSlots(arcade: ArcadeBar, bar: RenderActionBar): [SlotInit, number][] {
  // The common Cleanse (every hero; cmd 0: the key and the touch overlay do the input, like the other Arcade boxes).
  const need = arcade.magic === undefined || arcade.cleanseIn > 0 ? undefined : needsOrbsNote(CLEANSE_ORBS, arcade.magic);
  const out: [SlotInit, number][] = [[{
    kind: 'cleanse', cmd: 0, sprite: '', icon: ACTION_ICON.cleanse, touch: 'Cleanse', highlight: false, disabled: need !== undefined,
    progress: arcade.cleanseIn <= 0 ? 1 : clamp01(1 - arcade.cleanseIn / (arcade.cleanseTicks ?? CLEANSE_COOLDOWN)), note: need ?? leftNote('Cleanse', arcade.cleanseIn),
  }, CLEANSE_LABEL]];
  // Run Away (ranged hero) or Run Towards (melee): drains while the run lasts, then fills over its cooldown. Last, so no other box shifts.
  if (bar.run) {
    const r = bar.run;
    const running = bar.tick < r.activeUntil;
    const name = r.away ? RUN_AWAY_NAME : RUN_TOWARDS_NAME;
    const breakFree = !running && arcade.runBreak === true; // the thick frame tells it apart from a shaded, refused tile
    const block = running || breakFree ? undefined : arcade.runBlock;
    out.push([{
      kind: 'run', cmd: 0, sprite: '', icon: ACTION_ICON.dash, touch: 'Run', highlight: running || breakFree, disabled: block !== undefined, runAway: r.away,
      progress: running ? clamp01((r.activeUntil - bar.tick) / (r.activeTicks ?? RUN_TICKS)) : cooldownProgress(bar.tick, r.readyTick, r.cooldownTicks),
      note: running ? 'Running' : breakFree ? RUN_BREAK_NOTE : block !== undefined ? blockNote('run', block) : leftNote(name, r.readyTick - bar.tick),
    }, ACTION_COMMAND.run]);
  }
  return out;
}

/** Arcade bar: each row of boxes is centred on the 1280 px screen (the bar is as wide as its boxes, not stuck left). */
export function centreRows(slots: ActionSlot[]): ActionSlot[] {
  const rows = new Map<number, ActionSlot[]>();
  for (const s of slots) rows.set(s.y, [...(rows.get(s.y) ?? []), s]);
  const shifted = new Map<ActionSlot, number>();
  for (const row of rows.values()) {
    const left = Math.min(...row.map((s) => s.x));
    const right = Math.max(...row.map((s) => s.x + s.size));
    const dx = Math.floor((LOGICAL_W - (right - left)) / 2) - left;
    for (const s of row) shifted.set(s, dx);
  }
  return slots.map((s) => ({ ...s, x: s.x + (shifted.get(s) ?? 0) }));
}

/** Ticks (10 s at 50 Hz) after the match starts during which the Capture slot is announced as a new ability. */
export const CAPTURE_NOTICE_TICKS = 500;

/** "Snag unlocked!" line above the Capture slot, labelled with its live key; null when there is no Capture slot or the notice has timed out. */
export function captureHint(slots: readonly ActionSlot[], tick: number): { x: number; y: number; text: string } | null {
  const c = slots.find((s) => s.kind === 'capture');
  if (c === undefined || tick >= CAPTURE_NOTICE_TICKS) return null;
  const key = c.label === '' ? 'its key' : c.label;
  return { x: c.x, y: c.y - 28, text: `Snag unlocked! Press ${key} when the enemy is at ${String(CAPTURE_HEALTH_FRACTION * 100)}% health or less` };
}

/** The Command a click at (px, py) emits: the slot's key bit, or 0 (no command) if it hits no usable slot. */
export function commandAt(slots: readonly ActionSlot[], px: number, py: number): Command {
  for (const s of slots) {
    if (px >= s.x && px < s.x + s.size && py >= s.y && py < s.y + s.size) return s.disabled ? 0 : s.cmd;
  }
  return 0;
}

