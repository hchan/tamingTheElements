import type Phaser from 'phaser';
import { CHARACTERS, StatusId, type Command, type RenderView } from '@core/index';
import { LOGICAL_WIDTH as LOGICAL_W, coreDisplayWidth, crisp, followFontPx, phoneBoost, resolutionOf, viewHeight, viewWidth } from '../boot/viewport';
import { HUD_WIDTH } from './bars';
import { PANEL_W, PANEL_X } from './hud-chrome';
import { HUD_EDGE_DIM, HUD_INK } from './hud-math';
import { HUD_FONT } from './hud-ctx';
import { HUD_LABEL, HUD_TIP } from './hud-depths';
import { readyGlow } from './arcade-hud';
import { stunLine } from './stun-line';
import { castLockOf } from './cast-lock';
import { shakeOffset } from '../fx/camera-shake';
import { mute } from '../fx/grim-fx';
import { getPrefs } from '../platform/a11y/prefs';
import { publishBarLift, syncTouchOverlays } from './touch-overlay';
import { cleanseClockOf } from './cleanse-clock';
import { tagSlot } from './tag-slot';
import { HINT_STYLE } from './hint-style';
import { BAR_Y, CAPTURE_READY_COLOR, DEFAULT_KEY_LABELS, ELEMENT_TINT, KIND_TINT, LOGICAL_HEIGHT, TIP_LONG_PRESS_MS, TIP_SUPER_QUIET_MS, TOP_BORDER, arcadeBarOf, barTop, buildSlots, captureHint, commandAt, cooldownLook, mirrorSlots, readyEdge, showStrikeCues, slotParts, slotTip, strikeCues, tipExpired, tipPlacement, type ActionSlot, type ArcadeBar, type KeyLabels } from './action-bar';
import { groupSlots, HEADER_H, readoutTop } from './bar-groups';
import { publishBar } from './bar-spot';
import { RESULT_UP_KEY } from './banner-lanes';
import { publishStunLine } from './stun-call-spot';
import { playerLine, twoPlayerStunY } from './swap-notice';
import { magicSeen } from './magic-orbs';
import { barForMagic } from '../platform/cleanse-info';
import { SLOT_LABEL_BOOST_MAX } from './action-bar-layout';
import { ActionBarSlotArt, IDENTITY, type ScreenBox } from './action-bar-slot-art';
export type { ScreenBox };

/** A Snag never takes the last boss (core systems/capture.ts). */
const UNSNAGGABLE = CHARACTERS.find((c) => c.id === 'eternal-void')?.sprite;

/** Scenes that also carry Player 2's readout (local two-player): Player 1's stun line goes above it there. */
const twoPlayerScenes = new WeakSet<Phaser.Scene>();
/** Local two-player: Player 2's stun line takes its own row, this far above Player 1's. */
const STUN_ROW = 46;

/** Phaser renderer for the bar. Call `update()` each frame; clicks go to `emit` as Commands. */
export class ActionBarView extends ActionBarSlotArt {
  protected readonly gfx: Phaser.GameObjects.Graphics;
  /** Slot backgrounds, under the icons (the main graphics sit over them for frames and cooldown shading). */
  private readonly back: Phaser.GameObjects.Graphics;
  private slots: ActionSlot[] = [];
  private hint: Phaser.GameObjects.Text | undefined;
  private stunText: Phaser.GameObjects.Text | undefined;
  /** Last progress and ready-flash start (ms) per box, so any kind that comes back ready flashes the same way. */
  private readonly lastProgress = new Map<string, number>();
  private readonly flashStart = new Map<string, number>();
  private frame = 0;
  /** The hero the boxes were last drawn for; -1 before the first and outside Versus rules. */
  private hero = -1;
  /** Tooltip: the Text and what the player points at now (mouse, focus or long press). */
  private tipText: Phaser.GameObjects.Text | undefined;
  private manual: { touch: string } | { idx: number } | null = null;
  /** Tips stay hidden until this time (a super cut-in just started). */
  private superQuietUntil = 0;
  /** When the current tip target first showed, and its identity, so a tip that is never moved away from still expires. */
  private tipSince = 0;
  private tipId = '';
  private pressTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    scene: Phaser.Scene,
    private readonly view: RenderView,
    private readonly emit: (cmd: Command) => void,
    private readonly team = 0,
    private readonly labels: () => KeyLabels = () => DEFAULT_KEY_LABELS,
    /** Classic dressing: a dark panel, rounded slot frames and outlined key labels (Arcade keeps the plain legacy look). */
    styled = false,
    /** Arcade pan/zoom camera: keeps the bar fixed on screen by mapping its logical layout onto the visible window every frame. */
    private readonly place?: () => ScreenBox,
    /** Player 2's mirrored readout: small slots left-aligned above the main bar, no background panel, no overlays and no clicks (the keyboard drives it). */
    mirror = false,
  ) {
    super(scene, styled, mirror);
    this.back = scene.add.graphics().setDepth(98);
    this.gfx = scene.add.graphics().setDepth(100);
    if (mirror) twoPlayerScenes.add(scene);
    else {
      scene.input.on('pointerdown', this.onPointer);
      scene.input.on('pointermove', this.onMove);
      if (typeof document !== 'undefined') {
        for (const ev of ['pointermove', 'pointerout', 'pointerdown', 'pointerup', 'pointercancel', 'focusin', 'focusout']) document.addEventListener(ev, this.onDom, true);
      }
    }
  }

  /** Mouse over a box without a DOM overlay (the hero's attacks, Snag): the canvas pointer says which box. */
  private readonly onMove = (p: Phaser.Input.Pointer): void => {
    if (p.wasTouch || (this.manual !== null && 'touch' in this.manual)) return;
    const { x, y } = this.boxPoint(p);
    const idx = this.slots.findIndex((s) => x >= s.x && x < s.x + s.size && y >= s.y && y < s.y + s.size);
    this.manual = idx >= 0 ? { idx } : null;
  };

  /** Touch overlays (`#arcade<Name>`) cover their box: hover, keyboard focus and a long press on them show the tip. */
  private readonly onDom = (e: Event): void => {
    const el = e.target instanceof Element ? e.target.closest('[id^="arcade"]') : null;
    const touch = el && el.id.length > 6 ? el.id.slice(6) : '';
    const clearPress = (): void => {
      if (this.pressTimer !== undefined) clearTimeout(this.pressTimer);
      this.pressTimer = undefined;
    };
    const holdTip = (): void => {
      if (this.manual !== null && 'touch' in this.manual && this.manual.touch === touch) return;
      this.manual = { touch };
    };
    switch (e.type) {
      // A mouse that merely rests over a box (it clicked Fight! there, or the box appeared under it) is not a request for the tip: only real movement is.
      case 'pointermove':
        if (touch !== '' && (e as PointerEvent).pointerType === 'mouse') holdTip();
        break;
      case 'pointerout':
        if (touch !== '' && (e as PointerEvent).pointerType === 'mouse') this.manual = null;
        break;
      case 'focusin':
        if (touch !== '' && el?.matches(':focus-visible')) holdTip();
        break;
      case 'focusout':
        if (touch !== '') this.manual = null;
        break;
      case 'pointerdown':
        if (touch !== '' && (e as PointerEvent).pointerType !== 'mouse') {
          clearPress();
          this.pressTimer = setTimeout(holdTip, TIP_LONG_PRESS_MS);
        }
        break;
      default:
        clearPress();
        if ((e as PointerEvent).pointerType === 'touch' && this.manual !== null && 'touch' in this.manual) this.manual = null;
    }
  };

  /** The Charge touch button exists (a melee hero is on the team): keep its box even while a ranged hero is active. */
  private hasChargeButton(): boolean {
    return !this.mirror && typeof document !== 'undefined' && document.getElementById('arcadeCharge') !== null;
  }

  /** How far the team's Super hold has run, 0..1, filled up its box (scenes/swap-feedback.ts sets it); undefined: no hold. */
  holdFill: number | undefined;

  /** The share of the Super box the last redraw filled; undefined: it drew no fill. */
  private drawnHold: number | undefined;

  /** Top edge of the bar's panel in the bar's own 1280x720 box (last update); the camera frames the floor above it. */
  panelTop = BAR_Y;

  /** True once the team's magic has been above 0 (the flag is on): until then the bar shows no orb costs. */
  private magicSeen = false;

  update(): void {
    this.box = this.place?.() ?? IDENTITY;
    this.gfx.setPosition(this.box.x, this.box.y).setScale(this.box.scale);
    this.back.setPosition(this.box.x, this.box.y).setScale(this.box.scale);
    if (this.frame++ % 30 === 0) this.refreshPrefs();
    // Player 2's strip sits where the result card does: it steps aside while the card is up.
    const covered = this.mirror && this.scene.game.registry.get(RESULT_UP_KEY) === true;
    const raw = covered ? undefined : this.view.actionBar(this.team);
    const ar = this.view.arcade();
    if (ar) this.magicSeen = magicSeen(this.magicSeen, ar.magic);
    this.followHero(ar?.active(this.team === 1 ? 1 : 0) ?? -1);
    const bar = raw && barForMagic(raw, this.magicSeen);
    const k = coreDisplayWidth(this.scene) / LOGICAL_W;
    const clock = cleanseClockOf(this.view);
    if (bar && ar) clock.sync(ar.round, bar.tick);
    const extras = bar && ar ? arcadeBarOf(ar, this.team === 1 ? 1 : 0, this.hasChargeButton(), (id) => clock.leftIn(id, bar.tick), this.magicSeen, (id) => clock.totalOf(id)) : undefined;
    let built = bar ? buildSlots(bar, this.labels(), extras, k) : [];
    // Against a foe no Snag can take, neither the ready highlight nor the hint may offer one.
    const noSnag = built.some((s) => s.kind === 'capture') && !this.foeSnaggable();
    if (noSnag) built = built.map((s) => (s.kind === 'capture' ? { ...s, highlight: false } : s));
    const grouped = !this.mirror && extras ? groupSlots(built, k) : undefined;
    this.slots = this.mirror ? mirrorSlots(built, readoutTop(extras ? k : undefined)) : grouped ? grouped.slots : built;
    const top = grouped ? grouped.top : barTop(built.length, extras ? k : undefined);
    this.panelTop = top;
    publishBar(this.scene, this.slots, this.mirror);
    // QA r105 P3: landscape phones name the ability on the Strike circles too (CSS shows the third line only on coarse pointers).
    if (!this.mirror && extras && bar && this.frame % 10 === 1) showStrikeCues(strikeCues(bar.abilities));
    const g = this.gfx;
    g.clear();
    this.back.clear();
    this.drawPanel(g, top);
    this.drawnHold = undefined;
    const now = performance.now();
    this.slots.forEach((s, i) => {
      this.drawSlotBack(s);
      this.drawIcon(i, s);
      const look = this.trackLook(s, i, now);
      this.drawSlotFrame(g, s);
      this.drawCooldown(look, s);
      this.drawSuperGlow(g, s, now);
      this.drawHoldFill(g, s);
      this.drawBadge(g, s);
      this.text(i, s);
    });
    if (!this.mirror && this.team === 0) {
      const tag = this.slots.find((s) => s.kind === 'swap');
      if (tag) {
        tagSlot.x = tag.x + tag.size / 2;
        tagSlot.y = tag.y;
      }
    }
    this.drawHeaders(g, grouped?.headers ?? []);
    if (!this.mirror) this.drawHint(bar?.tick ?? 0, noSnag);
    // Player 2's readout says its own fighter's stun too.
    this.drawStun(extras, this.slots.some((s) => s.kind === 'swap'), ar ? this.silenceLabel(ar.active(this.team === 1 ? 1 : 0)) : undefined);
    if (extras && this.frame % 5 === 1) publishBarLift(this.mirror ? '--mirror-lift' : '--bar-lift', this.screenSlots(), this.mirror ? 0 : HEADER_H, this.scene.game.canvas);
    if (!this.mirror) {
      this.drawTip(now);
      if (extras && this.frame % 5 === 1) syncTouchOverlays(this.screenSlots().map((r, i) => ({ ...r, touch: this.slots[i]?.touch ?? '' })), this.scene.game.canvas);
    }
    for (let i = this.slots.length; i < this.icons.length; i++) {
      this.icons[i]?.setVisible(false);
      this.texts[i]?.setVisible(false);
      this.notes[i]?.setVisible(false);
    }
  }

  private refreshPrefs(): void {
    try {
      const prefs = getPrefs();
      this.reduced = prefs.reduceMotion;
      this.contrast = prefs.highContrast;
    } catch {
      this.reduced = false;
    }
  }

  private drawPanel(g: Phaser.GameObjects.Graphics, top: number): void {
  if (this.mirror) {
    // No panel: each slot keeps its own plate.
  } else if (this.slots.length > 0 && this.styled) {
    this.back.fillStyle(0x0b0a09, 0.86);
    this.back.fillRect(PANEL_X, top, PANEL_W, LOGICAL_HEIGHT - top);
    this.back.fillStyle(0xd8cdb8, 0.05);
    this.back.fillRect(PANEL_X, top, PANEL_W, 3);
    g.lineStyle(1, HUD_EDGE_DIM, 0.8);
    g.lineBetween(PANEL_X, top + 1, PANEL_X + PANEL_W, top + 1);
  } else if (this.slots.length > 0) {
    g.lineStyle(TOP_BORDER, 0x111111, 1);
    g.lineBetween(0, top + TOP_BORDER, HUD_WIDTH, top + TOP_BORDER);
  }
  }

  private drawSlotBack(s: ActionSlot): void {
    if (this.styled) {
      this.back.fillStyle(s.sprite === '' ? 0x070605 : 0x1d1e1f, 0.95);
      this.back.fillRoundedRect(s.x + 1, s.y + 1, s.size - 2, s.size - 2, 2);
    }
    if (this.dressed()) {
      // Label strip: a darker band under the icon so the words never sit on art.
      const p = slotParts(s.x, s.y, s.size, s.label.length);
      this.back.fillStyle(0x090807, 0.92);
      this.back.fillRect(p.strip.x, p.strip.y, p.strip.w, p.strip.h);
    }
    if (s.sprite !== '' && !this.mirror) {
      // A hero's own attack art is dark: a lit stone plate with a soft pale core keeps it from vanishing (same lift as the sheet's tiles).
      this.back.fillStyle(0x3a352c, 1);
      this.back.fillRect(s.x + 1, s.y + 1, s.size - 2, s.size - 2);
      this.back.fillStyle(0x6b6254, 0.55);
      this.back.fillRect(s.x + s.size * 0.15, s.y + s.size * 0.25, s.size * 0.7, s.size * 0.6);
    }
  }

  /** Another hero is in play: its ready boxes did not just come back. Tag and Super belong to the team and stay tracked. */
  private followHero(hero: number): void {
    if (hero === this.hero) return;
    this.hero = hero;
    for (const map of [this.lastProgress, this.flashStart]) {
      for (const key of map.keys()) if (!key.startsWith('swap:') && !key.startsWith('super:')) map.delete(key);
    }
  }

  /** Tracks ready flashes and the super-quiet window for one slot; returns its cooldown look. */
  private trackLook(s: ActionSlot, i: number, now: number): ReturnType<typeof cooldownLook> {
    const key = `${s.kind}:${String(s.cmd)}:${String(i)}`;
    const prev = this.lastProgress.get(key);
    if (prev !== undefined && prev < 1 && s.progress >= 1 && !s.disabled) this.flashStart.set(key, now);
    if (!this.mirror && prev !== undefined && prev >= 1 && s.progress < 1 && !s.disabled && s.kind === 'super') this.superQuietUntil = now + TIP_SUPER_QUIET_MS;
    this.lastProgress.set(key, s.progress);
    const started = this.flashStart.get(key);
    return cooldownLook(s.progress, s.disabled, { x: s.x, y: s.y, size: s.size }, started === undefined ? -1 : now - started, this.reduced);
  }

  private drawSlotFrame(g: Phaser.GameObjects.Graphics, s: ActionSlot): void {
    if (this.styled) {
      const ready = s.progress >= 1 && !s.disabled;
      const edge = this.dressed() ? mute(s.element !== undefined ? (ELEMENT_TINT[s.element] ?? 0xffffff) : KIND_TINT[s.kind], 0.5, 0.75) : readyEdge(s.element);
      g.lineStyle(s.highlight ? 3 : this.dressed() ? 2 : 1, s.highlight ? CAPTURE_READY_COLOR : ready ? edge : 0x2e2c29, 1);
      g.strokeRoundedRect(s.x + 1, s.y + 1, s.size - 2, s.size - 2, 2);
    } else {
      g.lineStyle(s.highlight ? 3 : 1, s.highlight ? CAPTURE_READY_COLOR : 0x000000, 1);
      g.strokeRect(s.x, s.y, s.size, s.size);
    }
  }

  private drawSuperGlow(g: Phaser.GameObjects.Graphics, s: ActionSlot, now: number): void {
    // r31: a full Super breathes a gold glow round its box (steady with reduced motion), so ready reads next to Dash and Guard.
    if (s.kind === 'super' && s.progress >= 1 && !s.disabled) {
      const br = readyGlow(now, this.reduced);
      // qa-r32: a steady, solid gold rim (always on, so it reads in any still) under the breathing halo, plus a stronger wash.
      for (const [grow, a] of [[8, 0.14], [5, 0.26], [3, 0.4]] as const) {
        g.lineStyle(2, 0xffe28a, a * br).strokeRect(s.x - grow, s.y - grow, s.size + grow * 2, s.size + grow * 2);
      }
      g.lineStyle(3, 0xffd966, 0.95).strokeRect(s.x - 1, s.y - 1, s.size + 2, s.size + 2);
      g.fillStyle(0xffe28a, 0.2 * br).fillRect(s.x, s.y, s.size, s.size);
    }
  }

  /** The running hold: a level rising up the Super box with a bright top edge. It moves only with the hold, so reduced motion needs no other look. */
  private drawHoldFill(g: Phaser.GameObjects.Graphics, s: ActionSlot): void {
    if (s.kind !== 'super' || this.holdFill === undefined) return;
    const h = s.size * Math.min(1, Math.max(0, this.holdFill));
    const top = s.y + s.size - h;
    g.fillStyle(0x4fc3ff, 0.6).fillRect(s.x, top, s.size, h);
    g.fillStyle(0xffffff, 1).fillRect(s.x, top, s.size, 3);
    this.drawnHold = h / s.size;
  }

  private drawBadge(g: Phaser.GameObjects.Graphics, s: ActionSlot): void {
    if (this.dressed() && s.label !== '') {
      const b = slotParts(s.x, s.y, s.size, s.label.length).badge;
      g.fillStyle(HUD_INK, 0.9);
      g.fillRoundedRect(b.x, b.y, b.w, b.h, 3);
      g.lineStyle(1, HUD_EDGE_DIM, 0.9);
      g.strokeRoundedRect(b.x, b.y, b.w, b.h, 3);
    } else if (!this.mirror && s.label !== '') {
      // A dark badge under the key so the number reads on any icon.
      g.fillStyle(HUD_INK, 0.82);
      g.fillRect(s.x + 2, s.y + 2, Math.max(18, s.label.length * 11 + 8), 20);
    }
  }

  destroy(): void {
    publishBar(this.scene, [], this.mirror);
    if (this.mirror) twoPlayerScenes.delete(this.scene);
    else {
      publishStunLine(this.scene, undefined);
      this.scene.input.off('pointerdown', this.onPointer);
      this.scene.input.off('pointermove', this.onMove);
      if (typeof document !== 'undefined') {
        for (const ev of ['pointermove', 'pointerout', 'pointerdown', 'pointerup', 'pointercancel', 'focusin', 'focusout']) document.removeEventListener(ev, this.onDom, true);
      }
      if (this.pressTimer !== undefined) clearTimeout(this.pressTimer);
      this.tipText?.destroy();
    }
    this.gfx.destroy();
    this.back.destroy();
    this.hint?.destroy();
    this.stunText?.destroy();
    this.icons.forEach((o) => { o.destroy(); });
    this.texts.forEach((o) => { o.destroy(); });
    this.notes.forEach((o) => { o.destroy(); });
    this.headerTexts.forEach((o) => { o.destroy(); });
  }

  /** Slot rects as the player sees them, in logical screen px (world transform of the bar's graphics through the live camera), for tests. */
  screenSlots(): { x: number; y: number; size: number; hold?: number }[] {
    const cam = this.scene.cameras.main;
    const res = resolutionOf(this.scene);
    const k = this.gfx.scaleX * cam.zoom / res;
    const shake = shakeOffset(cam);
    // Relative to the central 1280 box: the wide view adds (viewWidth - 1280) / 2 logical px left of it.
    const sx = (this.gfx.x - (cam.scrollX - shake.x + cam.width / 2 - cam.width / 2 / cam.zoom)) * cam.zoom / res - (viewWidth(this.scene) - LOGICAL_W) / 2;
    // Relative to the bottom-anchored 720 box: the tall view (portrait play) adds (viewHeight - 720) logical px above it.
    const sy = (this.gfx.y - (cam.scrollY - shake.y + cam.height / 2 - cam.height / 2 / cam.zoom)) * cam.zoom / res - (viewHeight(this.scene) - LOGICAL_HEIGHT);
    const hold = this.drawnHold;
    return this.slots.map((s) => ({ x: sx + s.x * k, y: sy + s.y * k, size: s.size * k, ...(s.kind === 'super' && hold !== undefined ? { hold } : {}) }));
  }

  /** Current slots (logical coordinates), for tests and the click probe. */
  get currentSlots(): readonly ActionSlot[] {
    return this.slots;
  }

  /** The pointer in the bar's logical px: world px on the fixed camera; on the panned one, its screen position in the central 1280 box. */
  private boxPoint(p: Phaser.Input.Pointer): { x: number; y: number } {
    if (!this.place) return { x: p.worldX, y: p.worldY };
    const res = resolutionOf(this.scene);
    // The bar's box sits at the bottom of the view: the tall view (portrait play) adds (viewHeight - 720) logical px above it.
    return { x: p.x / res - (viewWidth(this.scene) - LOGICAL_W) / 2, y: p.y / res - (viewHeight(this.scene) - LOGICAL_HEIGHT) };
  }

  private readonly onPointer = (p: Phaser.Input.Pointer): void => {
    if (p.button > 0) return; // the main button only
    // Fixed camera: world == logical. Panned camera: the bar is screen-fixed, so use the pointer's screen position in logical px.
    const at = this.boxPoint(p);
    const cmd = commandAt(this.slots, at.x, at.y);
    if (cmd !== 0) this.emit(cmd);
  };

  /** Tooltips show only for what the player points at or focuses (mouse, keyboard focus, long press), never on their own. */
  private tipTarget(now: number): ActionSlot | undefined {
    if (now < this.superQuietUntil) return undefined;
    const m = this.manual;
    if (m === null) {
      this.tipId = '';
      return undefined;
    }
    const id = 'touch' in m ? `t:${m.touch}` : `i:${String(m.idx)}`;
    if (id !== this.tipId) {
      this.tipId = id;
      this.tipSince = now;
    }
    if (tipExpired(this.tipSince, now)) return undefined;
    return 'touch' in m ? this.slots.find((s) => s.touch === m.touch) : this.slots[m.idx];
  }

  /** The tooltip: title and one line of effect in a dark panel above the box, shrunk to fit the screen on a phone. */
  private drawTip(now: number): void {
    const s = this.tipTarget(now);
    if (!s) {
      this.tipText?.setVisible(false);
      return;
    }
    const tip = slotTip(s, this.magicSeen);
    const tipPx = Math.round(16 * phoneBoost(this.scene, SLOT_LABEL_BOOST_MAX));
    this.tipText ??= this.scene.add.text(
      0, 0, '',
      crisp(this.scene, {
        fontFamily: HUD_FONT, fontSize: `${String(tipPx)}px`, color: '#e8dfc8',
        backgroundColor: '#0b0a09f0', padding: { x: 10, y: 6 }, wordWrap: { width: 420 }, lineSpacing: 3,
      }),
    ).setDepth(HUD_TIP);
    followFontPx(this.tipText, tipPx);
    const line = `${tip.title}\n${tip.text}`;
    if (this.tipText.text !== line) this.tipText.setText(line);
    const sc = this.box.scale;
    const w = this.tipText.width;
    const at = tipPlacement(s, w, this.tipText.height);
    this.tipText.setVisible(true).setPosition(this.wx(at.x), this.wy(at.y)).setScale(sc);
  }

  /** Big "why can't I act" line centred above the bar while the active hero is stunned or rooted (QA r119). */
  private drawStun(extras: ArcadeBar | undefined, hasTag: boolean, silence?: string): void {
    const said = stunLine(extras, hasTag) ?? silence;
    if (said === undefined) {
      this.stunText?.setVisible(false);
      if (!this.mirror) publishStunLine(this.scene, undefined);
      return;
    }
    const stunPx = Math.round(26 * phoneBoost(this.scene, 1.4));
    this.stunText ??= this.scene.add.text(
      0, 0, '',
      crisp(this.scene, { fontFamily: HUD_FONT, fontSize: `${String(stunPx)}px`, fontStyle: 'bold', color: '#ffe08a', backgroundColor: '#3a0d0dee', padding: { x: 14, y: 5 } }),
    ).setDepth(104).setOrigin(0.5, 1);
    followFontPx(this.stunText, stunPx);
    // In local two-player the rows over the bar are Player 2's readout and the refusal lines: the line goes above them,
    // named, Player 2's on a row of its own.
    const two = twoPlayerScenes.has(this.scene);
    const line = two ? playerLine(this.mirror ? 1 : 0, said) : said;
    const bottom = two ? twoPlayerStunY(readoutTop(coreDisplayWidth(this.scene) / LOGICAL_W)) - (this.mirror ? STUN_ROW : 0) : this.panelTop - 6;
    this.stunText.setVisible(true).setPosition(this.wx(LOGICAL_W / 2), this.wy(bottom)).setScale(this.box.scale);
    if (this.stunText.text !== line) this.stunText.setText(line);
    if (this.mirror) return;
    // The ASSIST / HYPER call reads this to stand beside the line (stun-call-spot `callBesideStun`).
    const { x, y, displayWidth: w, displayHeight: h } = this.stunText;
    publishStunLine(this.scene, { left: x - w / 2, right: x + w / 2, top: y - h, bottom: y });
  }

  /** `SILENCED 0.6s` while fighter `id` is silenced (cast-lock), else undefined. */
  private silenceLabel(id: number): string | undefined {
    if (id < 0) return undefined;
    let label: string | undefined;
    this.view.forEachStatus(id, (st) => {
      if (st.id === StatusId.silenced) label = castLockOf(st.expireTick - this.view.tick, st.expireTick - st.startTick)?.label;
    });
    return label;
  }

  private foeSnaggable(): boolean {
    let any = false;
    this.view.forEachCharacter((c) => { any ||= c.team !== this.team && c.sprite !== UNSNAGGABLE; });
    return any;
  }

  private drawHint(tick: number, noSnag: boolean): void {
    const h = noSnag ? null : captureHint(this.slots, tick);
    if (h === null) {
      this.hint?.setVisible(false);
      return;
    }
    const hintPx = Math.round(17 * phoneBoost(this.scene, 1.4));
    this.hint ??= this.scene.add.text(
      0, 0, '',
      crisp(this.scene, { fontFamily: HUD_FONT, fontSize: `${String(hintPx)}px`, fontStyle: 'bold', ...HINT_STYLE, padding: { x: 8, y: 3 } }),
    ).setDepth(HUD_LABEL);
    followFontPx(this.hint, hintPx);
    this.hint.setVisible(true).setPosition(this.wx(h.x), this.wy(h.y)).setScale(this.box.scale);
    if (this.hint.text !== h.text) this.hint.setText(h.text);
  }
}
