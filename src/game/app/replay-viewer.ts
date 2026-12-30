import { SIM_VERSION, TICK_MS, type ReplayFile } from '@core/menu-index';
import { el } from '@ui/dom';
import { backTarget } from '@ui/keyboard';
import type { Screen } from '@ui/screens/screen';
import { isMissingPart, MISSING_PART_TEXT, showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { mmss } from '../platform/text';
import { retryLoad } from '../platform/retry-load';
import type { ReplayStore } from '../platform/storage/replay-store';
import { teardown } from '../platform/test-hook';
import type { PlaybackControls, PlaybackSpeed, PlaybackStatus } from '../scenes/launch';
import { destroyGame, type GameHandle } from './game-handle';
import { INPUT_DISPLAY_ID, type InputDisplay } from './input-display';
import { MAX_REPLAY_BYTES, REPLAY_TOO_BIG, decodeShareText, encodeShareLink, encodeShareText, matchup, readShareLink, replayRefusal, replayTextRefusal, versionMark } from './replay-share';
import '@ui/styles/replay-share.css';

export interface ViewerDeps {
  /** Lists the last saved playtests, also with recording switched off again; absent lists none. */
  readonly replays: ReplayStore | undefined;
  readonly forceNoWebgl: boolean;
  /** A replay to open as soon as the screen mounts (the results screen's "Watch replay"). */
  readonly initial?: () => ReplayFile | undefined;
  /** Current URL fragment; defaults to location.hash. */
  readonly hash?: () => string;
}

const REPLAY_TICKS_PER_SECOND = 1000 / TICK_MS;

/** m:ss for a tick count at the sim tick rate (whole seconds, rounded down). */
export function formatReplayClock(tick: number): string {
  return mmss(Math.floor(Math.max(0, tick) / REPLAY_TICKS_PER_SECOND));
}

/** The visible position beside the status line. It names no state: the status line does that, so the bar says it once. */
export function describeProgress(s: PlaybackStatus): string {
  return `frame ${String(s.tick)} / ${String(s.total)} (${formatReplayClock(s.tick)} / ${formatReplayClock(s.total)})`;
}

/**
 * The screen-reader text: state, pause and speed only, never the frame counter, so the live region changes
 * only when something worth announcing changes (not 50 times a second).
 */
export function describeAnnouncement(s: PlaybackStatus): string {
  if (s.state === 'ok') return 'Replay finished';
  if (s.state === 'diverged') return `From ${formatReplayClock(s.divergentTick ?? s.tick)} this replay no longer matches the original fight`;
  return `${s.paused ? 'Paused' : 'Playing'} ${String(s.speed)}x`;
}

function menuButton(label: string): HTMLButtonElement {
  return el('button', 'menuButton', label);
}

function controlButton(
  controls: { current: PlaybackControls | undefined },
  idle: () => void,
): (id: string, label: string, run: (c: PlaybackControls) => void) => HTMLButtonElement {
  return (id, label, run) => {
    const b = menuButton(label);
    b.type = 'button';
    b.id = id;
    b.addEventListener('click', () => {
      if (controls.current) run(controls.current);
      else idle();
    });
    return b;
  };
}

function inputsToggle(inputs: { current: InputDisplay | undefined }, view: { showInputs: boolean }): HTMLButtonElement {
  const toggle = menuButton('Inputs: on');
  toggle.type = 'button';
  toggle.id = 'replayInputs';
  toggle.setAttribute('aria-pressed', 'true');
  toggle.setAttribute('aria-controls', INPUT_DISPLAY_ID);
  toggle.addEventListener('click', () => {
    view.showInputs = !view.showInputs;
    toggle.setAttribute('aria-pressed', String(view.showInputs));
    toggle.textContent = view.showInputs ? 'Inputs: on' : 'Inputs: off';
    inputs.current?.setVisible(view.showInputs);
  });
  return toggle;
}

function recentList(entries: readonly { readonly replay: ReplayFile }[], open: (r: ReplayFile) => void): HTMLElement {
  const recent = el('div', 'replayRecent');
  recent.setAttribute('role', 'group');
  recent.setAttribute('aria-label', 'Recent replays');
  recent.append('Recent:');
  entries.forEach((entry, i) => {
    // Marked before the click: a replay from another version is only refused once opened.
    const mark = versionMark(entry.replay.header.simVersion, SIM_VERSION);
    const who = matchup(entry.replay.header);
    const b = menuButton(`#${String(i + 1)}${who ? ` ${who}` : ''} (${formatReplayClock(entry.replay.header.tickCount)}${mark ? `, ${mark}` : ''})`);
    b.type = 'button';
    b.addEventListener('click', () => {
      open(entry.replay);
    });
    recent.append(b);
  });
  return recent;
}

/**
 * Phaser reads its box again only every 500 ms of game time, and on a window resize before this screen has moved the box, so
 * a box changed from here is refitted at once.
 */
function refit(game: GameHandle | undefined): void {
  if (game?.scale?.getParentBounds()) game.scale.refresh();
}

/**
 * Keeps `--replay-bar-h` on the screen at the bar's height, which changes with the window and with what the bar holds: the
 * arena is sized to end where the bar starts (replay-share.css). Returns the stop.
 */
function trackBarHeight(root: HTMLElement, bar: HTMLElement, changed: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => undefined;
  const observer = new ResizeObserver(() => {
    root.style.setProperty('--replay-bar-h', `${String(bar.offsetHeight)}px`);
    changed();
  });
  observer.observe(bar, { box: 'border-box' });
  return () => { observer.disconnect(); };
}

type Open = (candidate: ReplayFile) => Promise<void>;
type StatusLine = { textContent: string | null };

interface BarParts {
  readonly bar: HTMLElement;
  readonly input: HTMLInputElement;
  readonly status: HTMLElement;
  readonly progress: HTMLElement;
  /** Opens the current replay again from frame 0, also once it has finished. */
  readonly restart: HTMLButtonElement;
  /** Shows and hides the input columns, which changes the arena's width. */
  readonly toggle: HTMLButtonElement;
}

export const REPLAY_STATUS_ID = 'replayStatus';
const NO_REPLAY = 'Open a replay first.';
export const REPLAY_PROMPT = 'Choose a .replay.json file. To record your own fights, turn on Record Versus playtests in Settings, Advanced.';

/** What the viewer's player chose; it holds for every playback the screen starts. */
interface ViewChoices {
  showInputs: boolean;
  speed: PlaybackSpeed;
}

function buildBar(
  controls: { current: PlaybackControls | undefined },
  inputs: { current: InputDisplay | undefined },
  view: ViewChoices,
  current: { replay: ReplayFile | undefined },
): BarParts {
  const bar = el('div', 'replayBar');
  // It scrolls in a short window, and Firefox makes a scrolling box a Tab stop, so it needs a name.
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Replay controls');
  bar.append(el('h1', 'heading', 'Replay Viewer'));
  const input = el('input');
  input.type = 'file';
  input.id = 'replayFile';
  input.accept = 'application/json,.json';
  input.setAttribute('aria-label', 'Replay file');
  const status = el('span');
  status.id = REPLAY_STATUS_ID;
  status.setAttribute('role', 'status');
  status.textContent = REPLAY_PROMPT;
  // Visible progress (frame counter) is not a live region: it updates every frame.
  const progress = el('span');
  progress.id = 'replayProgress';
  // With nothing open a playback button says why it did nothing (a replay still loading is not "nothing open").
  const button = controlButton(controls, () => {
    if (!current.replay) status.textContent = NO_REPLAY;
  });
  // The display is its own lazy chunk (created on the first replay) so the menu entry chunk stays small.
  const toggle = inputsToggle(inputs, view);
  const restart = menuButton('Restart');
  restart.type = 'button';
  restart.id = 'replayRestart';
  // Once playback is over the Arena holds it: Play starts it again, the others say so instead of doing nothing.
  const live = (run: (c: PlaybackControls) => void, over?: () => void, again = '') => (c: PlaybackControls): void => {
    const ended = status.dataset['ended'];
    if (ended === undefined) run(c);
    else if (over) over();
    else status.textContent = `${ended}. Press Restart or Play to watch it again${again}.`;
  };
  // Also taken once playback is over: the next playback starts at it.
  const atSpeed = (speed: PlaybackSpeed): ((c: PlaybackControls) => void) => {
    const apply = live((c) => { c.setSpeed(speed); }, undefined, ` at ${String(speed)}x`);
    return (c) => {
      view.speed = speed;
      apply(c);
    };
  };
  const back = el('a', 'menuButton', 'Back');
  back.href = backTarget('replay');
  bar.append(
    input,
    restart,
    button('replayPause', 'Pause', live((c) => { c.setPaused(true); })),
    button('replayPlay', 'Play', live((c) => { c.setPaused(false); }, () => { restart.click(); })),
    button('replayHalf', '0.5x', atSpeed(0.5)),
    button('replay1x', '1x', atSpeed(1)),
    button('replay2x', '2x', atSpeed(2)),
    button('replayStep', 'Step', live((c) => { c.step(); })),
    toggle,
    status,
    progress,
    back,
  );
  return { bar, input, status, progress, restart, toggle };
}

interface ShareParts {
  readonly share: HTMLElement;
  readonly paste: HTMLTextAreaElement;
  readonly loadBtn: HTMLButtonElement;
  readonly copyBtn: HTMLButtonElement;
  readonly linkBtn: HTMLButtonElement;
}

function buildShare(): ShareParts {
  const share = el('div', 'replayShare');
  const paste = el('textarea');
  paste.id = 'replayPaste';
  paste.rows = 2;
  paste.setAttribute('aria-label', 'Replay text');
  paste.placeholder = 'Paste replay text here';
  const loadBtn = menuButton('Load pasted text');
  loadBtn.id = 'replayLoadText';
  loadBtn.type = 'button';
  const copyBtn = menuButton('Copy replay text');
  copyBtn.id = 'replayCopyText';
  copyBtn.type = 'button';
  const linkBtn = menuButton('Copy replay link');
  linkBtn.id = 'replayCopyLink';
  linkBtn.type = 'button';
  share.append(paste, loadBtn, copyBtn, linkBtn);
  return { share, paste, loadBtn, copyBtn, linkBtn };
}

/** Claims the viewer for a newly chosen replay; the answer says whether nothing was chosen since. */
type Claim = () => () => boolean;

/** So that a file or a text still being read does not replace a replay chosen after it. */
function latestChoice(): Claim {
  let chosen = 0;
  return () => {
    const mine = ++chosen;
    return () => mine === chosen;
  };
}

function reportInvalid(status: StatusLine, e: unknown): void {
  const message = e instanceof Error ? e.message : String(e);
  // A code file that did not load says nothing about the replay.
  status.textContent = isMissingPart(message) ? MISSING_PART_TEXT : `Invalid replay: ${message}`;
}

function wireFileInput(input: HTMLInputElement, status: StatusLine, open: Open, claim: Claim): void {
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const latest = claim();
    if (file.size > MAX_REPLAY_BYTES) {
      status.textContent = REPLAY_TOO_BIG;
      return;
    }
    void file
      .text()
      .then(async (text) => {
        const { parseReplayChecked } = await retryLoad(() => import('@core/lazy-index'));
        const r = parseReplayChecked(text);
        if (!latest()) return undefined;
        if (!r.ok) {
          status.textContent = replayTextRefusal(r.message, text, SIM_VERSION);
          return undefined;
        }
        return open(r.value);
      })
      .catch((e: unknown) => { if (latest()) reportInvalid(status, e); });
  });
}

function loadJson(json: string, status: StatusLine, open: Open, latest: () => boolean): void {
  void retryLoad(() => import('@core/lazy-index'))
    .then(async ({ parseReplayChecked }) => {
      const r = parseReplayChecked(json);
      if (!latest()) return undefined;
      if (!r.ok) {
        status.textContent = replayTextRefusal(r.message, json, SIM_VERSION);
        return undefined;
      }
      return open(r.value);
    })
    .catch((e: unknown) => { if (latest()) reportInvalid(status, e); });
}

function wireLoadText(parts: ShareParts, status: StatusLine, open: Open, claim: Claim): void {
  parts.loadBtn.addEventListener('click', () => {
    const decoded = decodeShareText(parts.paste.value);
    if (!decoded.ok) {
      status.textContent = decoded.message;
      return;
    }
    loadJson(decoded.json, status, open, claim());
  });
}

function wireCopyText(
  parts: ShareParts,
  status: StatusLine,
  current: { replay: ReplayFile | undefined },
): void {
  const { paste, copyBtn, linkBtn } = parts;
  const copy = (link: boolean): void => {
    const replay = current.replay;
    if (!replay) {
      status.textContent = NO_REPLAY;
      return;
    }
    void import('@core/lazy-index')
      .then(async ({ serializeReplay }) => {
        const json = serializeReplay(replay);
        const url = link ? encodeShareLink(location.href, json) : undefined;
        const text = url ?? encodeShareText(json);
        const noun = url ? 'link' : 'text';
        try {
          await navigator.clipboard.writeText(text);
          status.textContent = link && !url ? 'Replay too long for a link; replay text copied.' : `Replay ${noun} copied.`;
        } catch {
          // No clipboard permission: leave the text selected so it can be copied by hand.
          paste.value = text;
          paste.select();
          status.textContent = `${link && !url ? 'Replay too long for a link. ' : ''}Copy the selected replay ${noun}.`;
        }
      })
      .catch((e: unknown) => {
        status.textContent = `Could not copy: ${e instanceof Error ? e.message : String(e)}`;
      });
  };
  copyBtn.addEventListener('click', () => { copy(false); });
  linkBtn.addEventListener('click', () => { copy(true); });
}


interface ViewerCtx {
  readonly deps: ViewerDeps;
  readonly root: HTMLElement;
  readonly bar: HTMLElement;
  readonly status: HTMLElement;
  readonly progress: HTMLElement;
  readonly controls: { current: PlaybackControls | undefined };
  readonly inputs: { current: InputDisplay | undefined };
  readonly view: ViewChoices;
  readonly current: { replay: ReplayFile | undefined };
  readonly life: { disposed: boolean; generation: number };
  readonly session: { game: GameHandle | undefined; host: HTMLElement | undefined };
}

/** Lazily creates the input display (its own chunk); false when the screen was disposed meanwhile. */
async function ensureInputDisplay(ctx: ViewerCtx): Promise<boolean> {
  if (ctx.inputs.current) return true;
  const { createInputDisplay } = await retryLoad(() => import('./input-display'));
  if (ctx.life.disposed) return false;
  ctx.inputs.current ??= createInputDisplay();
  ctx.inputs.current.setVisible(ctx.view.showInputs);
  // Inside the bar, so the columns sit on top of it however many lines it wraps to (replay-share.css).
  ctx.bar.prepend(ctx.inputs.current.root);
  return true;
}

function playbackOptions(ctx: ViewerCtx, replay: ReplayFile): { replay: ReplayFile; onStatus: (s: PlaybackStatus) => void; attach: (c: PlaybackControls) => void } {
  const { status, progress, inputs, controls } = ctx;
  // Written only when it changes, so "Replay text copied." and the like stay on screen while the replay plays.
  let announced: string | undefined;
  return {
    replay,
    onStatus: (s) => {
      inputs.current?.update(s.tick);
      const text = describeAnnouncement(s);
      if (text !== announced) status.textContent = text;
      announced = text;
      // A message (copy, error) that took the status line would hide the state, so the progress carries it until the next change.
      progress.textContent = status.textContent.startsWith(text) ? describeProgress(s) : `${text}, ${describeProgress(s)}`;
      status.dataset['state'] = s.state;
      if (s.state === 'playing') delete status.dataset['ended'];
      else status.dataset['ended'] = text;
    },
    attach: (c) => {
      controls.current = c;
      // A new playback starts at 1x.
      if (ctx.view.speed !== 1) c.setSpeed(ctx.view.speed);
    },
  };
}

async function openReplay(ctx: ViewerCtx, candidate: ReplayFile): Promise<void> {
  const { root, status, life, session, deps } = ctx;
  const { validateReplay, setupFromHeader } = await retryLoad(() => import('@core/lazy-index'));
  const checked = validateReplay(candidate);
  if (!checked.ok || checked.value.header.simVersion !== SIM_VERSION) {
    status.textContent = replayRefusal(checked.ok ? '' : checked.message, candidate, SIM_VERSION);
    return;
  }
  const replay = checked.value;
  ctx.current.replay = replay;
  if (!(await ensureInputDisplay(ctx))) return;
  const versus = `,${replay.header.flags},`.includes(',rulesetArcade,');
  ctx.inputs.current?.setInputs(Array.isArray(replay.inputs) ? replay.inputs : undefined, versus);
  const mine = ++life.generation;
  const stale = (): boolean => life.disposed || mine !== life.generation;
  ctx.controls.current = undefined;
  delete status.dataset['ended'];
  destroyGame(session.game, session.host);
  session.game = undefined;
  session.host = undefined;
  await teardown.settled;
  if (stale()) return;
  if (!detectWebgl(deps.forceNoWebgl)) {
    showWebglError(root);
    return;
  }
  const { createGame } = await retryLoad(() => import('../boot/phaser-config'));
  if (stale()) return;
  const mountPoint = el('div');
  mountPoint.id = 'game';
  root.prepend(mountPoint);
  session.host = mountPoint;
  try {
    session.game = createGame(mountPoint, { setup: setupFromHeader(replay.header), playback: playbackOptions(ctx, replay) });
  } catch (e) {
    // Phaser refused to start: the replay file is fine, so do not report it as invalid.
    console.error('the replay could not start', e);
    mountPoint.remove();
    session.host = undefined;
    status.textContent = 'The replay could not start. Reload the page and try again.';
  }
}

/** Opens a replay without dropping a rejection: any failure lands on the status line. */
function safeOpen(status: StatusLine, open: Open, replay: ReplayFile): void {
  open(replay).catch((e: unknown) => { reportInvalid(status, e); });
}

function openInitial(ctx: ViewerCtx, open: Open, claim: Claim): void {
  const first = ctx.deps.initial?.();
  if (first) {
    safeOpen(ctx.status, open, first);
    return;
  }
  const linked = readShareLink(ctx.deps.hash?.() ?? location.hash);
  if (linked && !linked.ok) ctx.status.textContent = linked.message;
  else if (linked) loadJson(linked.json, ctx.status, open, claim());
}

/** Loads a replay file (or a recent playtest) and plays it in the Arena, verifying the recorded hashes. */
export function replayViewerScreen(deps: ViewerDeps): Screen {
  let node: HTMLElement | undefined;
  const life = { disposed: false, generation: 0 };
  const session: ViewerCtx['session'] = { game: undefined, host: undefined };
  let stopTracking: (() => void) | undefined;

  return {
    mount: (container) => {
      const root = el('div');
      node = root;
      root.id = 'replayViewer';
      const controls: ViewerCtx['controls'] = { current: undefined };
      const inputs: ViewerCtx['inputs'] = { current: undefined };
      const view: ViewChoices = { showInputs: true, speed: 1 };
      const current: ViewerCtx['current'] = { replay: undefined };
      const { bar, input, status, progress, restart, toggle } = buildBar(controls, inputs, view, current);
      root.append(bar);
      container.append(root);
      const shareParts = buildShare();
      bar.after(shareParts.share);
      const fitGame = (): void => { refit(session.game); };
      stopTracking = trackBarHeight(root, bar, fitGame);
      toggle.addEventListener('click', fitGame);
      const ctx: ViewerCtx = { deps, root, bar, status, progress, controls, inputs, view, current, life, session };
      const open: Open = (candidate) => openReplay(ctx, candidate);

      const claim = latestChoice();
      wireFileInput(input, status, open, claim);
      restart.addEventListener('click', () => {
        if (current.replay) safeOpen(status, open, current.replay);
        else status.textContent = NO_REPLAY;
      });
      wireLoadText(shareParts, status, open, claim);
      wireCopyText(shareParts, status, current);
      openInitial(ctx, open, claim);

      void deps.replays?.list().then((saved) => {
        // Kept by an earlier build with Cheats on: opening it is only ever refused.
        const entries = saved.filter((e) => e.replay.header.cheats !== true);
        if (life.disposed || entries.length === 0) return;
        bar.append(recentList(entries, (r) => {
          claim();
          safeOpen(status, open, r);
        }));
      }, () => undefined);
    },
    unmount: () => {
      life.disposed = true;
      stopTracking?.();
      // Phaser removes the canvas itself on destroy, so the DOM stays until then.
      destroyGame(session.game, node);
      session.game = undefined;
      session.host = undefined;
      node = undefined;
    },
  };
}
