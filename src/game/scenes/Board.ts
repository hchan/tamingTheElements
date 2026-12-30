import Phaser from 'phaser';
import { frameStep, newBoardFrameModel, swallowHeldDir, type BoardFrameModel, type FrameInput } from '../app/board-frame';
import { enableDemoPowerPoints } from '../app/board-demo-points';
import { cancel, dirFromPad, newCursor } from '../app/board-cursor';
import { BoardAiTurn, isAiTurn } from '../app/board-ai-turn';
import { BoardKeys, watchLostKeyUps } from '../app/board-held';
import { boardTakesKey, holdEscape, leaveControl } from '../app/board-keys';
import { createBoardPad } from '../app/board-pad-poll';
import { newBoardRun, type BoardRun, type FightRequest } from '../app/board-run';
import type { DrawItem, DrawPoint } from '../app/board-draw';
import { heroPortrait, pieceLabels } from '../app/board-piece-label';
import { paintItems, paintOverlay, PieceLabelPool } from './board-paint';
import { BoardArt, hudStyle } from './board-art';
import { resolutionOf } from '../boot/viewport';
import { isMeta } from '../input/key-map';
import { readPads } from './arena-faults';
import { noteDevice, padInHand } from '../platform/input/pad-used';
import { finishFight, keepDecided } from '../app/board-fight';
import { holdLine, pointLine } from '../app/board-controller';
import { boardLine } from '../app/board-lines';
import { boardCardLayout, boardResultCard, type BoardCardLayout, fitCard, resultReason } from '../app/board-result-card';
import { boardEndCard, boardEndLayout, endChoice, newGameSeed, openMenu } from '../app/board-end-card';
import { BoardKeeper } from '../app/board-save';
import { browserTourStorage } from '../app/tour-store';
import { BOARD_ROSTER, type Move } from '../../core';
import { arenaFightRunner, type BoardFightRunner } from './board-fight-runner';
import { boardSplitFlash } from '../app/board-split-flash';
import { getPrefs } from '../platform/a11y/prefs';
import { probeContest } from '../app/board-probe';
import { powerBannerFrame, powerBannerSide } from '../app/board-power-banner';
import { Announcer, createLiveRegion, isBoardCursorLine, type LiveRegion } from '../a11y/announcer';
import { SLEPT_MS } from '../platform/wake-watch';
import { isMissingPart, MISSING_PART_TEXT } from '../boot/error-screen';
import { sayReloadLine } from '../app/board-reload-line';
import { loadPicture } from '../assets/load-picture';

/** The card stays at least this long before a key dismisses it, and at most this long. */
const CARD_MIN_MS = 300;
const CARD_MAX_MS = 8000;
/** How long confirm and cancel must rest before the end card takes one (as `app/settle-presses.ts`). */
const END_REST_MS = 500;
/** Standard-mapping Start: a pad's way out of the Board, as Escape is the keyboard's. */
const PAD_START = 9;
const NEW_GAME_LINE = 'New game. Your turn.';

/** A function, so that a check made before the move does not narrow the one made after it. */
const isOver = (run: BoardRun): boolean => run.state.endedBy !== null;

/** Thin board scene (archon-board-layer): keys and pad in, `frameStep` for the model, the draw list into one Graphics. The computer plays side 1 (`board-ai-turn.ts`); the player fights each contest in the Arena (`board-fight-runner.ts`). Registered in the boot config but not autostarted (Boot is the first scene); opens from the Board toggle on Versus (and the dev `?ff=boardDemo` flag). */
export class Board extends Phaser.Scene {
  private model: BoardFrameModel | undefined;
  /** Power points of the demo run (seeded); drawn on the board and counted in the held readout. */
  private points: readonly DrawPoint[] | undefined;
  private gfx: Phaser.GameObjects.Graphics | undefined;
  /** Above the tokens and the cursor: the picked square's frame and the contest badges. */
  private overGfx: Phaser.GameObjects.Graphics | undefined;
  private labels: PieceLabelPool | undefined;
  private art: BoardArt | undefined;
  private cardGfx: Phaser.GameObjects.Graphics | undefined;
  private readonly keys = new BoardKeys();
  private readonly ai = new BoardAiTurn();
  private readonly keeper = new BoardKeeper();
  /** The card on screen is the end card: it never times out and waits for one of its two choices. */
  private over = false;
  /** A new or resumed game's greeting, said on the first frame. */
  private greeting: string | undefined;
  /** Numbers the spoken lines, so none is dropped for repeating an earlier one's words. */
  private said = 0;
  /** Leaves for the menu from the end card; replaceable in tests. */
  leave: () => void = openMenu;
  private boardPad = createBoardPad();
  private releaseEscape: (() => void) | undefined;
  private stopWatch: (() => void) | undefined;
  private stopKeyWatch: (() => void) | undefined;
  private stopReloadLine: (() => void) | undefined;
  private caption: Phaser.GameObjects.Text | undefined;
  private heldText: Phaser.GameObjects.Text | undefined;
  private bannerText: Phaser.GameObjects.Text | undefined;
  private bannerSide: 0 | 1 | undefined;
  private bannerAt: number | undefined;
  private live: LiveRegion | undefined;
  private announcer: Announcer | undefined;
  private pending: Move | undefined;
  private fighting = false;
  private pendingFight: FightRequest | undefined;
  /** The card on screen (a fight's result, or the end of the game); input waits on it. */
  private cardText: Phaser.GameObjects.Text | undefined;
  private cardAt: number | undefined;
  private endPressAt = 0;
  /** Wall clock at the last frame. */
  private seenAt = 0;
  /** Plays a board fight in the Arena; replaceable in tests (`runBoardFight` is the headless one). */
  fightRunner: BoardFightRunner = arenaFightRunner(this);
  /** Split flash on a contest start: its own Graphics, the start time and the band. */
  private flashGfx: Phaser.GameObjects.Graphics | undefined;
  private flashAt: number | undefined;
  private flashBand: FightRequest['stage'] | undefined;

  constructor() {
    super('Board');
  }

  private readonly onDown = (e: { code: string; repeat?: boolean; target?: EventTarget | null; ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean }): void => {
    // A Ctrl, Command or Alt chord is the browser's (Cmd+R reloads), never a Board key.
    const chord = e.ctrlKey === true || e.altKey === true || e.metaKey === true;
    if (!chord && boardTakesKey(e.code, e.target)) this.keys.down(e.code, e.repeat === true);
  };

  /** Escape stays on the Board while it has something of its own to drop or finish; otherwise the page leaves. */
  private readonly holdsEscape = (): boolean => {
    if (this.model === undefined) return false;
    if (this.model.run.state.endedBy !== null) return true; // Escape is one of the end card's choices
    if (this.fighting || this.pending !== undefined || this.cardText !== undefined || this.flashBand !== undefined) return true;
    // Not on the computer's turn: its piece stays selected after a failed contest, and Escape cannot drop that.
    return !isAiTurn(this.model.run) && (this.model.cursor.selected !== -1 || this.model.concedeAskedAt !== undefined);
  };

  private readonly onUp = (e: { code: string }): void => {
    // A Mac sends no key-up for a key let go while Command is down, so letting Command go lets everything go.
    if (isMeta(e.code)) this.keys.blur();
    else this.keys.up(e.code);
  };

  /** Window blur: Phaser resets its own keys without a keyup, so drop ours too. A result card gets its full time again. */
  private readonly onBlur = (): void => {
    this.keys.blur();
    this.cardAt = undefined;
  };

  /** `urgent` (a contest start, the give-up question) is spoken at once: the Board sleeps under the fight before a queued line's turn. */
  private readonly onLine = (line: string, urgent = false, parts?: readonly string[]): void => {
    this.caption?.setText(line);
    // A frame's lines are read one by one, so a reach line keeps its place while a newer square replaces the cursor line.
    const at = this.model === undefined ? '' : `${String(this.model.cursor.x)},${String(this.model.cursor.y)} `;
    for (const text of urgent || parts === undefined ? [line] : parts) {
      // Only the cursor's square may go unread as already heard: every other line answers a press or tells news.
      const key = isBoardCursorLine(text) ? `${at}${text}` : `${String(this.said++)} ${text}`;
      this.announcer?.say({ key, text, important: urgent });
    }
  };

  private openLive(): void {
    const live = createLiveRegion();
    this.live = live;
    this.announcer = new Announcer((text, assertive) => { live.speak(text, assertive); }, () => performance.now());
  }

  private closeLive(): void {
    this.live?.destroy();
    this.live = undefined;
    this.announcer = undefined;
  }

  /** A fight takes the screen: no second live region under the Arena's, and no held key, split flash or focused button left to act on it. */
  private readonly onSleep = (): void => {
    leaveControl(document.activeElement);
    this.closeLive();
    this.keys.blur();
    this.boardPad = createBoardPad(); // a button still held on wake is not a new press
    if (this.model !== undefined) this.model.concedeAskedAt = undefined;
    this.flashBand = this.flashAt = undefined;
    this.flashGfx?.clear();
  };

  private readonly onWake = (): void => {
    this.openLive();
  };

  /** Test builds defer the large portraits, so the Board loads any that are not there yet. */
  preload(): void {
    for (const hero of BOARD_ROSTER) {
      const p = heroPortrait(hero.id);
      if (p !== undefined && !this.textures.exists(p.key)) loadPicture(this.load, p.key, `${import.meta.env.BASE_URL}assets/${p.url}`);
    }
  }

  create(run: BoardRun): void {
    this.open(run);
    // Nothing on the board shows the Nexus count, so a resumed game says it (only one side can be on the Nexus).
    this.greeting = run.resumed === true
      ? [boardLine({ kind: 'resumed', round: run.state.round, yours: !isAiTurn(run) }), holdLine(run, 0, true) ?? holdLine(run, 1, true)].filter((l) => l !== undefined).join(' ')
      : NEW_GAME_LINE;
    this.gfx = this.add.graphics();
    this.labels = new PieceLabelPool(this);
    this.flashGfx = this.add.graphics().setDepth(10);
    this.cardGfx = this.add.graphics().setDepth(5);
    this.overGfx = this.add.graphics().setDepth(3);
    this.art = new BoardArt(this);
    const k = resolutionOf(this);
    this.caption = this.add.text(0, 0, '', hudStyle(18 * k));
    this.heldText = this.add.text(0, 0, '', hudStyle(20 * k));
    this.art.layout(this.scale.width, this.scale.height, this.heldText, this.caption);
    this.openLive();
    this.events.on('board-line', this.onLine);
    this.events.on('sleep', this.onSleep);
    this.events.on('wake', this.onWake);
    this.input.keyboard?.on('keydown', this.onDown);
    this.input.keyboard?.on('keyup', this.onUp);
    this.game.events.on('blur', this.onBlur);
    this.stopKeyWatch = watchLostKeyUps(window, this.onBlur);
    this.releaseEscape = holdEscape(this.holdsEscape);
    this.stopWatch = this.keeper.watch();
    // game.destroy(true) sends DESTROY and never SHUTDOWN: run the teardown once for either (as Hud.ts does).
    const teardown = (): void => {
      this.events.off('shutdown', teardown);
      this.events.off('destroy', teardown);
      this.shutdown();
    };
    this.events.once('shutdown', teardown);
    this.events.once('destroy', teardown);
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      if (window.__TTE__) window.__TTE__.board = { contest: (attackerWins) => this.testContest(attackerWins), heldText: () => this.heldText?.text ?? '', cardShown: () => this.cardText !== undefined };
    }
  }

  /** Puts a game on the board, new or resumed. */
  private open(run: BoardRun): void {
    this.points = enableDemoPowerPoints(run);
    this.model = newBoardFrameModel(run, newCursor());
    this.keeper.open(run);
  }

  /** Test-build hook (`__TTE__.board.contest`): starts a contest for the side to move and resolves it with the given result, so the card shows. */
  private testContest(attackerWins: boolean): boolean {
    if (this.model === undefined || this.pending !== undefined) return false;
    const c = probeContest(this.model.run);
    if (c === undefined) return false;
    this.keeper.keep(this.model.run);
    this.pending = c.move;
    this.pendingFight = c.fight;
    this.startFlash(c.fight);
    this.resolveFight(attackerWins);
    return true;
  }

  override update(time: number): void {
    if (this.model === undefined || this.gfx === undefined) return;
    this.drawFlash(time);
    this.announcer?.flush(); // releases a line queued inside the announcer gap, also while the card waits
    const pads = readPads();
    let pressed = this.keys.drain();
    let pad = this.boardPad(pads);
    // The Board holds the pad, so the menus do not note it.
    if (pad !== undefined && (pad.pressed.length > 0 || dirFromPad(...(pad.axes ?? [0, 0])) !== undefined)) noteDevice('pad');
    // A contest is waiting for its fight: nothing on the board moves until the result is in.
    if (this.fighting) return;
    if (this.greeting !== undefined) {
      this.events.emit('board-line', this.greeting);
      this.greeting = undefined;
    }
    // A sleep may send no event; a gap in the wall clock gives the card its full time again, as a blur does.
    const now = Date.now();
    if (now - this.seenAt >= SLEPT_MS) this.cardAt = undefined;
    this.seenAt = now;
    if (this.cardText !== undefined) {
      this.cardAt ??= time;
      if (time - this.cardAt < CARD_MIN_MS) return;
      if (this.over) {
        this.choose(endChoice(pressed, pad?.pressed ?? []), pad, time);
        return;
      }
      if (pressed.length === 0 && (pad?.pressed.length ?? 0) === 0 && time - this.cardAt < CARD_MAX_MS) return;
      this.hideCard();
      // The press that closed the card does nothing else.
      pressed = [];
      if (pad !== undefined) pad = { ...pad, pressed: [] };
      swallowHeldDir(this.model, { held: this.keys.held, pad, nowMs: time });
    }
    // Checked before any input: a fight that ended the game shows its own card first, then this one.
    if (isOver(this.model.run)) {
      this.showEnd(time);
      return;
    }
    // Start leaves for the menu (the game is kept), unless the Board has something of its own to drop or finish, as for Escape.
    if (pad?.pressed.includes(PAD_START) === true && !this.holdsEscape()) {
      this.leave();
      return;
    }
    // On the computer's turn the player's keys and pad are dropped; its move goes in as a confirm, so both sides share one path.
    const aiInput = this.ai.frame(this.model, { nowMs: time, busy: this.pending !== undefined || this.fighting, pressed, padPressed: pad?.pressed ?? [] });
    const input = aiInput ?? { held: this.keys.held, pressed, pad };
    const { items, held, line, parts, fight, pending, urgent } = frameStep(this.model, { ...input, nowMs: time, width: this.scale.width, height: this.scale.height, points: this.points });
    if (this.heldText !== undefined && this.caption !== undefined) this.art?.layout(this.scale.width, this.scale.height, this.heldText, this.caption);
    this.paint(items, held);
    this.drawBanner(time);
    this.keeper.moved(this.model.run);
    // The move ended the game: the end card says it, in the player's own words.
    if (isOver(this.model.run)) {
      this.showEnd(time);
      return;
    }
    const extra = fight !== undefined || urgent === true ? [true] : parts === undefined ? [] : [false, parts];
    if (line !== undefined) this.events.emit('board-line', line, ...extra);
    if (fight !== undefined) {
      this.keeper.keep(this.model.run);
      this.pending = pending;
      this.pendingFight = fight;
      this.startFlash(fight);
      this.events.emit('board-fight', { fight, pending });
      this.runFight(fight, pending).catch((e: unknown) => { this.failFight(e); });
    }
  }

  private paint(items: readonly DrawItem[], held: string | undefined): void {
    if (this.model === undefined || this.gfx === undefined || this.overGfx === undefined) return;
    const { selected } = this.model.cursor;
    paintItems(this.gfx, items, selected);
    paintOverlay(this.overGfx, items, selected);
    this.labels?.sync(this.gfx, pieceLabels(items, this.model.run.state.pieces, selected));
    this.heldText?.setText((held ?? '').replace(': ', ':\n'));
  }

  /** Draws the board as it now stands, with no input, so the result card does not cover the frame from before the fight. */
  private repaint(): void {
    if (this.model === undefined) return;
    const { items, held } = frameStep(this.model, { held: [], pressed: [], nowMs: 0, width: this.scale.width, height: this.scale.height, points: this.points });
    // The fight's Arena may have widened the game, and it stays so: the floor and panels move with the squares.
    if (this.heldText !== undefined && this.caption !== undefined) this.art?.layout(this.scale.width, this.scale.height, this.heldText, this.caption);
    this.paint(items, held);
  }

  /** Shows the banner once when a side takes all six power points; it fades out by itself. */
  private drawBanner(time: number): void {
    const side = this.model === undefined ? undefined : powerBannerSide(this.points, this.model.run.state.pieces);
    if (side !== this.bannerSide) { this.bannerSide = side; this.bannerAt = side === undefined ? undefined : time; }
    const frame = side === undefined || this.bannerAt === undefined ? undefined : powerBannerFrame(time - this.bannerAt, side, this.scale.width, this.scale.height, getPrefs().reduceMotion);
    if (frame === undefined) { this.bannerText?.destroy(); this.bannerText = undefined; return; }
    this.bannerText ??= this.add.text(0, 0, '', { ...hudStyle(30 * resolutionOf(this)), backgroundColor: '#0e0b09', align: 'center' }).setDepth(11);
    this.bannerText.setText(frame.text).setFixedSize(frame.rect.w, frame.rect.h).setPosition(frame.rect.x, frame.rect.y).setAlpha(frame.alpha);
  }

  private startFlash(fight: FightRequest): void {
    this.flashAt = undefined;
    this.flashBand = fight.stage;
  }

  /** Draws the split flash over the board for its short life; the first frame stamps the start time. */
  private drawFlash(time: number): void {
    const g = this.flashGfx;
    if (g === undefined || this.flashBand === undefined) return;
    this.flashAt ??= time;
    const frame = boardSplitFlash(time - this.flashAt, this.scale.width, this.scale.height, this.flashBand, getPrefs().reduceMotion);
    g.clear();
    if (frame === undefined) { this.flashBand = undefined; this.flashAt = undefined; return; }
    for (const r of frame.rects) { g.fillStyle(r.color, frame.alpha); g.fillRect(r.x, r.y, r.w, r.h); }
  }

  /** The caller of `resolveFight`: runs the fight for the pending contest and hands the result back. One fight at a time. */
  private async runFight(fight: FightRequest, move: Move | undefined): Promise<void> {
    this.fighting = true;
    const side = this.model?.run.state.pieces.find((p) => p.id === move?.pieceId)?.side ?? 0;
    try {
      const result = await this.fightRunner(fight, side, (wins) => { if (this.model && move && this.pending === move) keepDecided(this.model.run, move, wins, browserTourStorage()); });
      if (this.pending === move) this.resolveFight(result.attackerWins, result.gaveUp, result.drawn);
    } finally {
      this.fighting = false;
    }
  }

  /** A fight runner or save that threw: logs it, tells the player, and clears the contest so the move can be tried again (it is not re-run by itself). Fight code that did not load asks for a reload instead, as trying again cannot work. */
  private failFight(e: unknown): void {
    console.error('board fight failed', e);
    this.pending = undefined;
    this.pendingFight = undefined;
    this.flashBand = this.flashAt = undefined;
    const theirs = this.model !== undefined && isAiTurn(this.model.run);
    if (theirs) this.ai.hold();
    const again = `The contest could not finish. ${theirs ? 'Press confirm to try again.' : 'Try the move again.'}`;
    const say = (line: string): void => { this.events.emit('board-line', line); };
    if (!isMissingPart(e instanceof Error ? e.message : String(e))) { say(again); return; }
    this.stopReloadLine?.();
    this.stopReloadLine = sayReloadLine(MISSING_PART_TEXT, say, () => this.caption?.text);
  }

  /** Finishes the contest kept from the last `board-fight` event: plays it, saves the run, announces it. Does nothing when none is pending. */
  resolveFight(attackerWins: boolean, gaveUp?: boolean, drawn?: boolean): void {
    if (this.model === undefined || this.pending === undefined) return;
    const move = this.pending;
    const fight = this.pendingFight;
    this.pending = undefined;
    this.pendingFight = undefined;
    const mover = this.model.run.state.pieces.find((p) => p.id === move.pieceId);
    const event = finishFight(this.model.run, move, attackerWins, browserTourStorage());
    this.model.cursor = cancel(this.model.cursor); // the turn is over: no selection is left for the other side
    this.repaint();
    if (fight === undefined || mover === undefined || event.kind === 'step') {
      this.events.emit('board-line', boardLine(event));
      return;
    }
    // The board keeps its own health (applyMove), not the Arena's: read the survivor after the turn ended (which may heal it), as the panel does.
    const hp = this.model.run.state.pieces.find((p) => p.id === (attackerWins ? move.pieceId : move.targetId))?.hp ?? 0;
    const card = boardResultCard({
      attackerHero: fight.attackerHero, defenderHero: fight.defenderHero, attackerSide: mover.side, attackerWins,
      attackerHp: attackerWins ? hp : 0, defenderHp: attackerWins ? 0 : hp, band: fight.stage, ...(gaveUp ? { gaveUp } : {}), ...(drawn ? { drawn } : {}),
    });
    const won = boardLine({ kind: 'fight-won', winner: card.winner.hero, loser: card.loser.hero, health: card.hpLeft });
    this.events.emit('board-line', [resultReason(card), won, attackerWins ? pointLine(this.points, move, fight.attackerHero) : undefined, holdLine(this.model.run, mover.side)].filter((l) => l !== undefined).join(' '));
    const k = resolutionOf(this);
    this.showCard(boardCardLayout(card, this.scale.width / k, this.scale.height / k, padInHand()));
  }

  /** The end of the game: who won, why, and the two choices. */
  private showEnd(time: number): void {
    if (this.model === undefined) return;
    const card = boardEndCard(this.model.run.state);
    const k = resolutionOf(this);
    this.repaint();
    this.showCard(boardEndLayout(card, this.scale.width / k, this.scale.height / k));
    this.over = true;
    this.cardAt = this.endPressAt = time;
    this.events.emit('board-line', card.spoken, true);
  }

  private choose(choice: ReturnType<typeof endChoice>, pad: FrameInput['pad'], time: number): void {
    if (choice === undefined) return;
    // The card follows the last fight by itself: a mashed attack key must not start a new game or leave.
    const mashed = time - this.endPressAt < END_REST_MS;
    this.endPressAt = time;
    if (mashed) return;
    if (choice === 'menu') this.leave();
    if (choice !== 'new' || this.model === undefined) return;
    this.hideCard();
    this.ai.reset();
    this.open(newBoardRun(newGameSeed(this.model.run.seed), this.model.run.level));
    swallowHeldDir(this.model, { held: this.keys.held, pad, nowMs: time });
    this.repaint();
    this.events.emit('board-line', NEW_GAME_LINE, true);
  }

  /** Draws a card over the board and its tokens: one panel in its own Graphics, one centred Text. */
  private showCard(lay: BoardCardLayout): void {
    if (this.cardGfx === undefined) return;
    this.hideCard();
    this.bannerText?.destroy(); // it draws above the cards and would never fade under one
    this.bannerText = undefined;
    const k = resolutionOf(this);
    const nominal = { x: lay.rect.x * k, y: lay.rect.y * k, w: lay.rect.w * k, h: lay.rect.h * k };
    const pad = 16 * k;
    this.cardText = this.add.text(nominal.x, nominal.y + pad, lay.lines.join('\n'), { ...hudStyle(17 * k), align: 'center', fixedWidth: nominal.w, wordWrap: { width: nominal.w - 32 * k }, lineSpacing: 8 * k }).setDepth(6);
    const { x, y, w, h } = fitCard(nominal, this.cardText.height, pad);
    this.cardText.setPosition(x, y + pad);
    this.cardGfx.fillStyle(lay.color, 0.95);
    this.cardGfx.fillRect(x, y, w, h);
    this.cardGfx.lineStyle(Math.max(2, 3 * k), 0x8a7448, 1);
    this.cardGfx.strokeRect(x, y, w, h);
    this.cardAt = undefined;
  }

  private hideCard(): void {
    this.cardGfx?.clear();
    this.cardText?.destroy();
    this.cardText = undefined;
    this.cardAt = undefined;
    this.over = false;
  }

  shutdown(): void {
    this.input.keyboard?.off('keydown', this.onDown);
    this.input.keyboard?.off('keyup', this.onUp);
    this.game.events.off('blur', this.onBlur);
    this.releaseEscape?.();
    this.releaseEscape = undefined;
    this.stopWatch?.();
    this.stopWatch = undefined;
    this.stopKeyWatch?.();
    this.stopKeyWatch = undefined;
    this.stopReloadLine?.();
    this.stopReloadLine = undefined;
    this.events.off('board-line', this.onLine);
    this.events.off('sleep', this.onSleep);
    this.events.off('wake', this.onWake);
    this.caption?.destroy();
    this.caption = undefined;
    this.heldText?.destroy();
    this.heldText = undefined;
    this.art?.destroy();
    this.art = undefined;
    this.bannerText?.destroy();
    this.bannerText = this.bannerSide = this.bannerAt = undefined;
    this.closeLive();
    this.labels?.destroy();
    this.labels = undefined;
    this.gfx?.destroy();
    this.overGfx?.destroy();
    this.overGfx = undefined;
    this.flashGfx?.destroy();
    this.flashGfx = undefined;
    this.flashBand = this.flashAt = undefined;
    this.gfx = undefined;
    this.model = undefined;
    this.points = undefined;
    this.pending = undefined;
    this.pendingFight = undefined;
    this.greeting = undefined;
    this.hideCard();
    this.cardGfx?.destroy();
    this.cardGfx = undefined;
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      if (window.__TTE__) delete window.__TTE__.board;
    }
    this.fighting = false;
    this.ai.reset();
    this.keys.blur();
    this.boardPad = createBoardPad();
  }
}
