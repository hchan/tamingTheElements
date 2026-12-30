import { el } from '@ui/dom';
import type { Command } from '@core/index';
import { setPauseExtra } from '../a11y/pause-dialog';
import { isMeta } from '../input/key-map';
import { getBindings, type Bindings } from '../platform/input/bindings';
import { createInputDisplay, INPUT_DISPLAY_LABEL } from './input-display';
import { collapseHistory, formatHistory } from '../hud/input-history';
import { heldInput } from './training-input-model';
import { listGhostChoices, pickGhostAgent, type GhostPickEntry } from './training-ghost-pick';
import { createReplayStore, type ReplayStore } from '../platform/storage/replay-store';
import { DEFAULT_TRAINING_PANEL } from './training-panel-model';
import { createClipController } from './training-clip';
import { ComboTracker } from './training-combo';
import { cycleDrill, DrillTracker, type Drill } from './training-drills';
import { assistFrameData, LastCastTracker, superFrameData, teamHyperFrameData, type AssistRules, type TeamHyperRules } from './training-frame-data';
import { DEFAULT_PICK, type ArcadePick } from './arcade-pick';
import type { FrameData, TrainingPanelState } from './training-panel-model';
import { CancelWindowTracker, cancelWindowText } from '../hud/cancel-window';
import { trainingPanel } from './training-panel-view';
import { destroyGame, type GameHandle } from './game-handle';
import { MISSING_PART_TEXT, showErrorScreen, showWebglError } from '../boot/error-screen';
import { SLOW_LOAD_MS } from '../boot/game-guard';
import { detectWebgl } from '../boot/webgl-check';
import { getUiFlags } from '../platform/flags';
import { retryLoad } from '../platform/retry-load';
import { notify } from '../platform/storage/notices';
import type { ArenaLaunch } from '../scenes/launch';
import type { TrainingSession } from './training-setup';
import '../../ui/styles/training-panel.css';
import '../../ui/styles/training-layout.css';

/**
 * The `#training` route (Help > Training), its own chunk: the practice options panel plus a read-only display of the keys
 * you are holding, so you can check what the game reads from your keyboard. A live match against a TrainingDummy runs above
 * the panel (Phaser loads lazily, and only where WebGL exists); nothing is saved or recorded. The panel's dummy mode and
 * Reset reach that match; "Infinite meter" refills team 0's hyper meter each tick through the launch's tickCheats.
 */
export interface TrainingPage {
  readonly root: HTMLElement;
  /** Detaches the key listeners and destroys the match. */
  dispose(): void;
}

/** Returns the function that mounts each launch into `host`, replacing the previous match. */
export type TrainingRunner = (host: HTMLElement) => { run: (l: ArenaLaunch) => void; stop: () => void };

const LOADING_LINE = 'trainingLoading';

/**
 * The stage is empty while the fight's code downloads: say so. A wait that gets long also gives a pad its B on Back
 * (ui/pad-nav), not sooner: a B pressed as the fight comes up must not leave the page.
 */
function startLoading(arena: HTMLElement, back: HTMLElement): () => void {
  const line = el('p', LOADING_LINE, 'Loading...');
  arena.append(line);
  const timer = setTimeout(() => { if (line.parentNode) back.dataset['loadingBack'] = ''; }, SLOW_LOAD_MS);
  return () => { clearTimeout(timer); };
}

/** The fight is on the stage: the pad reads the fight from here, not the Back link. */
function endLoading(arena: HTMLElement): void {
  arena.querySelector(`.${LOADING_LINE}`)?.remove();
  arena.parentElement?.querySelector(':scope > [data-loading-back]')?.removeAttribute('data-loading-back');
}

/**
 * A lazy chunk failed to load, or Phaser refused to start: say so instead of leaving the page without a fight (as Practice
 * does). The alert also gives a pad its menu keys back (ui/pad-nav).
 */
function failStart(node: HTMLElement, err: unknown): void {
  console.error('training could not start', err);
  showErrorScreen(node, 'Training could not start', err instanceof Error ? err.message : String(err));
}

const phaserRunner: TrainingRunner = (host) => {
  let game: GameHandle | undefined;
  let node: HTMLElement | undefined;
  let epoch = 0;
  return {
    run: (launch) => {
      const mine = ++epoch;
      void retryLoad(() => import('../boot/phaser-config')).then(({ createGame }) => {
        if (epoch !== mine) return;
        destroyGame(game, node);
        game = undefined; // should the next one not start, stop() must not wait on this one a second time
        node = el('div');
        node.id = 'game';
        host.querySelector('[role="alert"]')?.remove();
        host.append(node);
        game = createGame(node, launch);
        endLoading(host);
      }).catch((err: unknown) => {
        // Only while this run is still current (stop() bumps the epoch on dispose).
        if (epoch === mine) failStart(host, err);
      });
    },
    stop: () => {
      epoch++;
      destroyGame(game, node);
      game = undefined;
      node = undefined;
    },
  };
};

/** The read-only "Keys held" group: the container and the `output` its text is written to. */
function buildKeysDisplay(): { display: HTMLElement; keys: HTMLElement } {
  const display = el('div', 'trainingInput');
  display.id = 'trainingInput';
  display.setAttribute('role', 'group');
  display.setAttribute('aria-label', INPUT_DISPLAY_LABEL);
  const keys = el('output', 'trainingInputKeys', '·');
  keys.id = 'trainingInputKeys';
  keys.dataset['empty'] = 'true';
  display.append(el('div', 'trainingInputTitle', 'Keys held'), keys);
  return { display, keys };
}

/** Tracks the keys held on `doc` and writes them into the "Keys held" output; returns the detach. */
function watchHeldKeys(doc: Document, keys: HTMLElement, fightKeys: () => Bindings): () => void {
  const held = new Set<string>();
  const show = (): void => {
    const h = heldInput(held, fightKeys());
    keys.textContent = h.text;
    keys.setAttribute('aria-label', h.spoken);
    keys.dataset['empty'] = String(held.size === 0);
  };
  const down = (e: KeyboardEvent): void => { held.add(e.code); show(); };
  // A Mac sends no key-up for a key let go while Command is down, so letting Command go empties the list.
  const up = (e: KeyboardEvent): void => { if (isMeta(e.code)) held.clear(); else held.delete(e.code); show(); };
  const clear = (): void => { held.clear(); show(); };
  // A browser menu takes the key-up of a held key; a cancelled one (the arena's) does not open.
  const menu = (e: Event): void => { if (!e.defaultPrevented) clear(); };
  doc.addEventListener('contextmenu', menu);
  doc.addEventListener('keydown', down);
  doc.addEventListener('keyup', up);
  window.addEventListener('blur', clear);
  doc.addEventListener('visibilitychange', clear);
  return () => {
    doc.removeEventListener('contextmenu', menu);
    doc.removeEventListener('keydown', down);
    doc.removeEventListener('keyup', up);
    window.removeEventListener('blur', clear);
    doc.removeEventListener('visibilitychange', clear);
  };
}

type SceneHook = NonNullable<ArenaLaunch['arcadeView']>;

/** View-only: the panel's Hitboxes toggle, and the frame data of the last moves cast (polled per frame). */
function attachViewProbes(
  drills: DrillTracker,
  arena: Parameters<SceneHook>[0],
  view: Parameters<SceneHook>[1],
  alpha: Parameters<SceneHook>[2],
  panel: ReturnType<typeof trainingPanel>,
  isDisposed: () => boolean,
): void {
  const casts = new LastCastTracker();
  const foeCasts = new LastCastTracker(1);
  const combos = new ComboTracker();
  const cancels = new CancelWindowTracker();
  let lastHits = 0;
  let inCombo = false;
  // A new match (Reset, Restart, a drill or ghost change): the readouts of the last one no longer describe anything.
  drills.restarted();
  panel.setCombo(undefined);
  panel.setFrameData(undefined, 0);
  panel.setFrameData(undefined, 1);
  void retryLoad(() => import('../fx/hitbox-overlay')).then(({ mountHitboxOverlay }) => {
    if (!isDisposed()) mountHitboxOverlay(arena, view, alpha, () => panel.state().showHitboxes);
  }, () => { notify(MISSING_PART_TEXT); }); // training goes on, but the Hitboxes option would silently do nothing
  const onUpdate = (): void => {
    if (isDisposed()) { stop(); return; }
    const fd = casts.poll(view);
    if (fd) panel.setFrameData(fd, 0);
    const foeFd = foeCasts.poll(view);
    if (foeFd) {
      panel.setFrameData(foeFd, 1);
      drills.countered();
    }
    const ar = view.arcade();
    if (ar) {
      panel.setCancel(cancelWindowText(cancels.update(0, ar.gameTick, ar.comboHits[0])));
      if (ar.comboHits[0] > 0 && !inCombo) drills.comboStarted();
      inCombo = ar.comboHits[0] > 0;
    }
    const combo = combos.poll(view);
    if (combo) {
      panel.setCombo(combo);
      panel.setDrill(drills.record(combo, combo.hits >= lastHits ? lastHits : 0));
      lastHits = combo.hits;
    }
  };
  // A Super moves nothing on the action bar: the sim event names its caster.
  const onSim = (e: Event): void => {
    if (isDisposed()) { stop(); return; }
    const { kind, caster = -1 } = (e as CustomEvent<{ kind?: string; caster?: number }>).detail;
    const ar = view.arcade();
    if (kind !== 'super' || !ar) return;
    const team = [0, 1].find((t) => ar.active(t) === caster);
    if (team === undefined) return;
    panel.setFrameData(superFrameData(ar.heroId(caster)), team);
    if (team === 1) drills.countered();
  };
  const stop = (): void => {
    arena.events.off('update', onUpdate).off('shutdown', stop).off('destroy', stop);
    window.removeEventListener('tte:sim-event', onSim);
  };
  window.addEventListener('tte:sim-event', onSim);
  arena.events.on('update', onUpdate);
  arena.events.once('shutdown', stop);
  arena.events.once('destroy', stop);
}

/** The panel's Assist row: the frame data of the pick's off-field partner (FUN-DESIGN 2.31); undefined without a partner or with assists off. */
export function assistRowFor(pick: Pick<ArcadePick, 'partner'>, rules?: AssistRules): FrameData | undefined {
  return pick.partner === undefined ? undefined : assistFrameData(pick.partner, rules);
}

/** The panel's Team hyper row: it calls a benched teammate, so there is none without a partner. */
export function teamHyperRowFor(pick: Pick<ArcadePick, 'partner'>, rules?: TeamHyperRules): FrameData | undefined {
  return pick.partner === undefined ? undefined : teamHyperFrameData(rules);
}

export interface TrainingPageOptions {
  readonly pick?: ArcadePick;
  readonly assistRules?: AssistRules;
  readonly teamHyperRules?: TeamHyperRules;
  /** The options the panel opens with, and where each change goes, so that the route can keep them between visits. */
  readonly initial?: TrainingPanelState;
  readonly onOptions?: (s: TrainingPanelState) => void;
}

const MOTION_SAMPLES = 40;
/** dir8 index (0 east, counter-clockwise, y down; see core math/dir8) by right-left x and down-up y, indexed (y+1)*3+(x+1). */
const DIR8_BY_SIGNS: readonly number[] = [3, 2, 1, 4, -1, 0, 5, 6, 7];
/** Screen-relative notation (facing 1): 6 is screen-right. Cmd bits: up 1, down 2, left 4, right 8. */
function dirOfCmd(cmd: number): number {
  const x = ((cmd & 8) !== 0 ? 1 : 0) - ((cmd & 4) !== 0 ? 1 : 0);
  const y = ((cmd & 2) !== 0 ? 1 : 0) - ((cmd & 1) !== 0 ? 1 : 0);
  return DIR8_BY_SIGNS[(y + 1) * 3 + x + 1] as number;
}
function motionText(dirs: readonly number[]): string {
  return `Motion: ${formatHistory(collapseHistory(dirs), { skipNeutral: true })}`;
}

/** The "Motion" line under the history: the directions you gave, newest last; hidden with the Input display. */
function buildMotion(shown: boolean): { motion: HTMLElement; record: (cmd: Command) => void } {
  const motion = el('p', 'trainingMotion');
  motion.hidden = !shown;
  const dirs: number[] = [];
  const show = (): void => { motion.textContent = motionText(dirs); };
  show();
  return {
    motion,
    record: (cmd) => {
      if (dirs.push(dirOfCmd(cmd)) > MOTION_SAMPLES) dirs.shift();
      show();
    },
  };
}

export function createTrainingPage(
  doc: Document = document,
  runner?: TrainingRunner,
  replays: Pick<ReplayStore, 'list'> = createReplayStore(() => Date.now()),
  opts: TrainingPageOptions = {},
): TrainingPage {
  const root = el('div', 'menuPage trainingPage');
  const title = el('h1', 'heading', 'Training');
  const back = el('a', 'menuLink', 'Back');
  back.setAttribute('href', '#help');
  let session: TrainingSession | undefined;
  const clips = createClipController({
    showSlot: (s) => { panel.setClipSlot(s); },
    chosenMode: () => panel.state().dummyMode,
    session: () => session,
  });
  let entries: readonly GhostPickEntry[] = [];
  const initial = opts.initial ?? DEFAULT_TRAINING_PANEL;
  let ghost = DEFAULT_TRAINING_PANEL.ghost;
  let ghostId = DEFAULT_TRAINING_PANEL.ghostReplayId;
  const applyGhost = (): void => {
    const side = ghost;
    const id = ghostId;
    const list = entries;
    // The picked replay's ghost; an empty list gives a standing dummy (pickGhostAgent).
    session?.setGhost(list.length > 0 && side !== 'off' ? () => pickGhostAgent(list, id, side) : undefined);
  };
  const drills = new DrillTracker();
  const selectDrill = (next: Drill | undefined): void => {
    drills.select(next);
    panel.setDrill(drills.progress());
    session?.setForceHitStun(next?.forceHitStun === true);
  };
  const panel = trainingPanel({
    initial,
    onChange: (s) => {
      opts.onOptions?.(s);
      session?.setMode(clips.mode(s.dummyMode));
      session?.setInfiniteMeter(s.infiniteMeter);
      if (s.ghost !== ghost || s.ghostReplayId !== ghostId) {
        ghost = s.ghost;
        ghostId = s.ghostReplayId;
        applyGhost();
      }
      history.setVisible(s.showInputs);
      motion.hidden = !s.showInputs;
      // A drill holds only while the dummy does what it asks for.
      const drill = drills.progress().drill;
      if (drill && (s.dummyMode !== drill.dummy || s.ghost !== 'off')) selectDrill(undefined);
    },
    onClipRequest: (req) => { clips.request(req); },
    onDrillCycle: () => {
      const next = cycleDrill(drills.progress().drill);
      drills.select(undefined); // the dummy is set up first, so the change does not end the new drill
      if (next) {
        panel.dispatch({ type: 'ghostOff' });
        panel.dispatch({ type: 'setDummyMode', mode: next.dummy });
      }
      selectDrill(next);
    },
    onReset: () => { session?.reset(); },
  });
  const arena = el('div', 'trainingArena');
  arena.id = 'trainingArena';

  const { display, keys } = buildKeysDisplay();

  // Recent-commands history of your fighter (left) beside the dummy (right), one entry per sim tick.
  const history = createInputDisplay();
  history.root.classList.add('trainingHistory');
  history.setVisible(initial.showInputs);

  const { motion, record } = buildMotion(initial.showInputs);

  root.append(title, el('p', 'trainingHint', 'Hold keys to see what the game reads.'), arena, panel.root, display, history.root, motion, back);

  let disposed = false;
  let fightKeys = getBindings(); // a fight reads the keys saved when it was launched; Reset launches again
  const detach = watchHeldKeys(doc, keys, () => fightKeys);
  // Once per tick of the live fight, with what the sim got: your keys, pad or action bar, and the dummy's command. A held
  // fight (pause dialog, hidden tab) plays no tick, so nothing is recorded then.
  const onCommands = (cmds: readonly [Command, Command]): void => {
    // The match is destroyed a frame after dispose, so a last tick may still arrive: it must not touch the DOM.
    if (disposed) return;
    history.sample(cmds);
    clips.sample(cmds[0]);
    record(cmds[0]);
  };
  void replays.list().then((l) => {
    entries = l;
    if (!disposed && l.length > 0) panel.dispatch({ type: 'setGhostReplays', replays: listGhostChoices(l) });
  }, () => undefined);
  const mount = runner ?? (detectWebgl(false, () => doc.createElement('canvas')) ? phaserRunner : undefined);
  if (!mount) showWebglError(arena); // say so where the fight would be, not an empty box
  const match = mount?.(arena);
  // With a fight up, a pad reaches the panel from the pause dialog, with the fight held.
  const offExtra = match ? setPauseExtra({ id: 'pauseTraining', label: () => 'Training options', run: (aside) => { aside(panel.root); } }) : undefined;
  let stopLoadingTimer: (() => void) | undefined;
  if (match) {
    arena.dataset['fight'] = ''; // pad menu keys stand down, from the first moment of loading (ui/pad-nav)
    stopLoadingTimer = startLoading(arena, back);
    const seed = getUiFlags(window.location.search).seed ?? Date.now() >>> 0;
    void retryLoad(() => import('./training-setup')).then(({ trainingSession }) => {
      if (disposed) return;
      session = trainingSession((l) => { fightKeys = getBindings(); match.run(l); }, seed, undefined, (arena, view, alpha) => {
        attachViewProbes(drills, arena, view, alpha, panel, () => disposed);
      }, onCommands);
      // Hand over what the panel chose while the session was loading.
      clips.flush();
      session.setMode(clips.mode(panel.state().dummyMode));
      session.setInfiniteMeter(panel.state().infiniteMeter);
      if (drills.progress().drill?.forceHitStun === true) session.setForceHitStun(true);
      panel.setAssistFrameData(assistRowFor(opts.pick ?? DEFAULT_PICK, opts.assistRules));
      panel.setTeamHyperFrameData(teamHyperRowFor(opts.pick ?? DEFAULT_PICK, opts.teamHyperRules));
      if (ghost !== 'off') applyGhost();
      session.start();
    }, (err: unknown) => {
      if (!disposed) failStart(root, err);
    });
  }
  return {
    root,
    dispose: () => {
      disposed = true;
      stopLoadingTimer?.();
      offExtra?.();
      session?.dispose();
      session = undefined;
      match?.stop();
      detach();
    },
  };
}

let page: TrainingPage | undefined;
/** The plain options as last left, for as long as the tab lives. A drill and a ghost start off; a recorded clip is gone, so Playback does too. */
let kept: TrainingPanelState = DEFAULT_TRAINING_PANEL;
const keep = ({ dummyMode, infiniteMeter, showHitboxes, showInputs }: TrainingPanelState): void => {
  kept = { ...DEFAULT_TRAINING_PANEL, dummyMode: dummyMode === 'playback' ? 'stand' : dummyMode, infiniteMeter, showHitboxes, showInputs };
};

export function unmountTraining(): void {
  page?.dispose();
  page?.root.remove();
  page = undefined;
}

export function mountTraining(container: HTMLElement): void {
  unmountTraining();
  page = createTrainingPage(document, undefined, undefined, { initial: kept, onOptions: keep });
  container.append(page.root);
}
