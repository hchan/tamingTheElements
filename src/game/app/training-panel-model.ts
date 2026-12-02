import { DUMMY_MODES, type DummyMode } from './training-dummy';
import type { GhostChoice as ReplayChoice } from './training-ghost-pick';

/** The practice options the panel edits. Pure data: wiring to the sim and the menu lives elsewhere. */
export interface TrainingPanelState {
  readonly dummyMode: DummyMode;
  readonly infiniteMeter: boolean;
  /** Render-only hitbox and hurtbox overlay (src/game/fx/hitbox-overlay.ts). */
  readonly showHitboxes: boolean;
  /** Live recent-commands chips (src/game/app/input-display.ts). */
  readonly showInputs: boolean;
  /** Which side of the newest saved replay the dummy replays (`off`: it follows `dummyMode`). */
  readonly ghost: GhostChoice;
  /** True when a replay is saved locally; without one the Ghost row is disabled. */
  readonly ghostAvailable: boolean;
  /** Saved replays the Ghost replay row can pick from, newest first (from `listGhostChoices`). */
  readonly ghostReplays: readonly ReplayChoice[];
  /** Id of the picked replay; `undefined` follows the newest. */
  readonly ghostReplayId: number | undefined;
}

const GHOST_CHOICES = ['off', 'p1', 'p2'] as const;
type GhostChoice = (typeof GHOST_CHOICES)[number];

const GHOST_LABELS: Readonly<Record<GhostChoice, string>> = {
  off: 'Off',
  p1: 'Last replay P1',
  p2: 'Last replay P2',
};

export const GHOST_NONE_NOTE = 'Play a match first to save a replay';

export const DEFAULT_TRAINING_PANEL: TrainingPanelState = {
  dummyMode: 'stand',
  infiniteMeter: false,
  showHitboxes: false,
  showInputs: true,
  ghost: 'off',
  ghostAvailable: false,
  ghostReplays: [],
  ghostReplayId: undefined,
};

/** Label of the picked replay: its place in the newest-first list and its save date (UTC). */
export function ghostReplayLabel(replays: readonly ReplayChoice[], id: number | undefined): string {
  const i = id === undefined ? 0 : replays.findIndex((r) => r.id === id);
  const hit = replays[i < 0 ? 0 : i];
  if (!hit) return 'None saved';
  return `${i <= 0 ? 'Newest' : `Replay ${String(i + 1)} of ${String(replays.length)}`} (${new Date(hit.savedAt).toISOString().slice(0, 10)})`;
}

export type TrainingPanelRow =
  | { readonly kind: 'action'; readonly id: 'reset'; readonly label: string }
  | {
      readonly kind: 'toggle';
      readonly id: 'infiniteMeter' | 'showHitboxes' | 'showInputs';
      readonly label: string;
      readonly on: boolean;
    }
  | {
      readonly kind: 'choice';
      readonly id: 'dummyMode';
      readonly label: string;
      readonly value: DummyMode;
      readonly valueLabel: string;
    }
  | {
      readonly kind: 'ghost';
      readonly id: 'ghost';
      readonly label: string;
      readonly value: GhostChoice;
      readonly valueLabel: string;
      readonly disabled: boolean;
      /** Shown beside the row while it is disabled. */
      readonly note?: string;
    }
  | {
      readonly kind: 'ghostReplay';
      readonly id: 'ghostReplay';
      readonly label: string;
      readonly valueLabel: string;
      readonly disabled: boolean;
      readonly note?: string;
    };

export type TrainingPanelAction =
  | { readonly type: 'reset' }
  | { readonly type: 'toggleInfiniteMeter' }
  | { readonly type: 'toggleShowHitboxes' }
  | { readonly type: 'toggleShowInputs' }
  | { readonly type: 'cycleDummyMode'; readonly step?: 1 | -1 }
  | { readonly type: 'setDummyMode'; readonly mode: DummyMode }
  | { readonly type: 'cycleGhost' }
  | { readonly type: 'cycleGhostReplay' }
  | { readonly type: 'setGhostReplays'; readonly replays: readonly ReplayChoice[] }
  | { readonly type: 'setGhostAvailable'; readonly available: boolean };

export const DUMMY_MODE_LABELS: Readonly<Record<DummyMode, string>> = {
  stand: 'Stand',
  guard: 'Guard',
  guardAfterHit: 'Guard after hit',
  counter: 'Counter',
  dashAway: 'Dash away',
  playback: 'Playback',
};

/** Rows in display order: reset, infinite meter, dummy behaviour, hitboxes, inputs, ghost. */
export function trainingPanelRows(state: TrainingPanelState): readonly TrainingPanelRow[] {
  return [
    { kind: 'action', id: 'reset', label: 'Reset position' },
    { kind: 'toggle', id: 'infiniteMeter', label: 'Infinite meter', on: state.infiniteMeter },
    {
      kind: 'choice',
      id: 'dummyMode',
      label: 'Dummy',
      value: state.dummyMode,
      valueLabel: DUMMY_MODE_LABELS[state.dummyMode],
    },
    { kind: 'toggle', id: 'showHitboxes', label: 'Hitboxes', on: state.showHitboxes },
    { kind: 'toggle', id: 'showInputs', label: 'Input display', on: state.showInputs },
    {
      kind: 'ghost',
      id: 'ghost',
      label: 'Ghost',
      value: state.ghost,
      valueLabel: GHOST_LABELS[state.ghost],
      disabled: !state.ghostAvailable,
      ...(state.ghostAvailable ? {} : { note: GHOST_NONE_NOTE }),
    },
    {
      kind: 'ghostReplay',
      id: 'ghostReplay',
      label: 'Ghost replay',
      valueLabel: ghostReplayLabel(state.ghostReplays, state.ghostReplayId),
      disabled: state.ghostReplays.length === 0,
      ...(state.ghostReplays.length === 0 ? { note: GHOST_NONE_NOTE } : {}),
    },
  ];
}

interface TrainingPanelResult {
  readonly state: TrainingPanelState;
  /** True when the caller must reset positions and health; the state itself does not change. */
  readonly resetRequested: boolean;
}

export function applyTrainingPanelAction(
  state: TrainingPanelState,
  action: TrainingPanelAction,
): TrainingPanelResult {
  switch (action.type) {
    case 'reset':
      return { state, resetRequested: true };
    case 'toggleInfiniteMeter':
      return { state: { ...state, infiniteMeter: !state.infiniteMeter }, resetRequested: false };
    case 'toggleShowHitboxes':
      return { state: { ...state, showHitboxes: !state.showHitboxes }, resetRequested: false };
    case 'toggleShowInputs':
      return { state: { ...state, showInputs: !state.showInputs }, resetRequested: false };
    case 'setDummyMode':
      return { state: { ...state, dummyMode: action.mode }, resetRequested: false };
    case 'cycleGhost': {
      if (!state.ghostAvailable) return { state, resetRequested: false };
      const i = GHOST_CHOICES.indexOf(state.ghost);
      const next = GHOST_CHOICES[(i + 1) % GHOST_CHOICES.length] ?? 'off';
      return { state: { ...state, ghost: next }, resetRequested: false };
    }
    case 'cycleGhostReplay': {
      const n = state.ghostReplays.length;
      if (n === 0) return { state, resetRequested: false };
      const i = state.ghostReplayId === undefined ? 0 : Math.max(0, state.ghostReplays.findIndex((r) => r.id === state.ghostReplayId));
      const id = state.ghostReplays[(i + 1) % n]?.id;
      // Picking a replay while the ghost is off turns it on (as the foe's side).
      return { state: { ...state, ghostReplayId: id, ghost: state.ghost === 'off' ? 'p2' : state.ghost }, resetRequested: false };
    }
    case 'setGhostReplays': {
      const keep = state.ghostReplayId !== undefined && action.replays.some((r) => r.id === state.ghostReplayId);
      return {
        state: { ...state, ghostReplays: action.replays, ghostReplayId: keep ? state.ghostReplayId : undefined, ghostAvailable: action.replays.length > 0, ghost: action.replays.length > 0 ? state.ghost : 'off' },
        resetRequested: false,
      };
    }
    case 'setGhostAvailable':
      if (action.available === state.ghostAvailable) return { state, resetRequested: false };
      return { state: { ...state, ghostAvailable: action.available, ghost: action.available ? state.ghost : 'off' }, resetRequested: false };
    case 'cycleDummyMode': {
      const n = DUMMY_MODES.length;
      const i = DUMMY_MODES.indexOf(state.dummyMode);
      const next = DUMMY_MODES[(i + (action.step ?? 1) + n) % n] ?? state.dummyMode;
      return { state: { ...state, dummyMode: next }, resetRequested: false };
    }
  }
}

// --- Frame data readout (separate section) ---------------------------------------------------

/** Ticks (50 Hz) of one move's phases. Supplied by the training scene from the sim; this module stays pure. */
export interface FrameData {
  readonly startup: number;
  readonly active: number;
  readonly recovery: number;
  /** False when the ability data has no wind-up, so `startup` is not a measurement; the readout shows n/a. */
  readonly startupKnown?: boolean;
}

/** Text for the readout line; `undefined` before any move has been thrown. Total = startup + active + recovery. */
export function frameDataText(fd: FrameData | undefined): string {
  if (!fd) return 'Last move: none';
  const total = fd.startup + fd.active + fd.recovery;
  const startup = fd.startupKnown === false ? 'n/a' : `${String(fd.startup)}f`;
  return `Startup ${startup} / Active ${String(fd.active)}f / Recovery ${String(fd.recovery)}f (total ${String(total)}f)`;
}

// --- Dummy clip recording (separate section) -------------------------------------------------

/** Where the record-and-replay slot of the dummy stands. `ticks` is the clip length at 50 Hz. */
export type ClipSlot =
  | { readonly phase: 'empty' }
  | { readonly phase: 'recording' }
  | { readonly phase: 'ready'; readonly ticks: number };

export const EMPTY_CLIP_SLOT: ClipSlot = { phase: 'empty' };

type ClipSlotAction =
  | { readonly type: 'startRecording' }
  | { readonly type: 'stopRecording'; readonly ticks: number }
  | { readonly type: 'clear' };

/** Start discards an old clip; stop with zero ticks leaves the slot empty; stop while not recording is ignored. */
export function applyClipSlotAction(slot: ClipSlot, action: ClipSlotAction): ClipSlot {
  switch (action.type) {
    case 'startRecording':
      return { phase: 'recording' };
    case 'stopRecording':
      if (slot.phase !== 'recording') return slot;
      return action.ticks >= 1 ? { phase: 'ready', ticks: action.ticks | 0 } : EMPTY_CLIP_SLOT;
    case 'clear':
      return EMPTY_CLIP_SLOT;
  }
}

/** Panel text for the slot; a ready clip shows its length in frames and seconds. */
export function clipSlotText(slot: ClipSlot): string {
  switch (slot.phase) {
    case 'empty':
      return 'Dummy clip: none';
    case 'recording':
      return 'Dummy clip: recording...';
    case 'ready':
      return `Dummy clip: ${String(slot.ticks)}f (${(slot.ticks / 50).toFixed(1)}s)`;
  }
}

/** Playback only makes sense with a clip, so the dummy falls back to Stand without one. */
export function effectiveDummyMode(mode: DummyMode, slot: ClipSlot): DummyMode {
  return mode === 'playback' && slot.phase !== 'ready' ? 'stand' : mode;
}
