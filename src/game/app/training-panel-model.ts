import { TICKS_PER_SEC } from '../hud/stun-secs';
import { INPUT_DISPLAY_LABEL } from './input-display';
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
  /** Saved replays the Ghost row can pick from, newest first (from `listGhostChoices`). */
  readonly ghostReplays: readonly ReplayChoice[];
  /** Id of the picked replay; `undefined` follows the newest. */
  readonly ghostReplayId: number | undefined;
}

type GhostChoice = 'off' | 'p1' | 'p2';

const GHOST_LABELS: Readonly<Record<GhostChoice, string>> = {
  off: 'Off',
  p1: 'P1',
  p2: 'P2',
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

/** The player's own calendar day of an instant (`YYYY-MM-DD`, always Gregorian). U+2011 non-breaking hyphens keep the date whole when the panel button wraps. */
function localDay(ms: number): string {
  const d = new Date(ms);
  // Beyond what a date holds (damaged storage): no date rather than "NaN".
  if (Number.isNaN(d.getTime())) return '';
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('\u2011');
}

/** Label of the picked replay: its place in the newest-first list, who fought and the local date it was saved on; empty when none is listed. */
export function ghostReplayLabel(replays: readonly ReplayChoice[], id: number | undefined): string {
  const i = id === undefined ? 0 : replays.findIndex((r) => r.id === id);
  const hit = replays[i < 0 ? 0 : i];
  if (!hit) return '';
  const date = localDay(hit.savedAt);
  const place = i <= 0 ? 'Newest' : `Replay ${String(i + 1)} of ${String(replays.length)}`;
  const about = [date, hit.mark].filter(Boolean).join(', ');
  return `${place}${hit.who ? `, ${hit.who}` : ''}${about ? ` (${about})` : ''}`;
}

/** The one Ghost row's value: Off, or the picked replay (default newest) and the side it replays. */
function ghostValueLabel(state: TrainingPanelState): string {
  if (state.ghost === 'off') return GHOST_LABELS.off;
  const replay = ghostReplayLabel(state.ghostReplays, state.ghostReplayId);
  return replay ? `${replay} ${GHOST_LABELS[state.ghost]}` : `Newest ${GHOST_LABELS[state.ghost]}`;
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
    };

export type TrainingPanelAction =
  | { readonly type: 'reset' }
  | { readonly type: 'toggleInfiniteMeter' }
  | { readonly type: 'toggleShowHitboxes' }
  | { readonly type: 'toggleShowInputs' }
  | { readonly type: 'cycleDummyMode'; readonly step?: 1 | -1 }
  | { readonly type: 'setDummyMode'; readonly mode: DummyMode }
  | { readonly type: 'cycleGhost' }
  | { readonly type: 'ghostOff' }
  | { readonly type: 'restoreGhost'; readonly ghost: GhostChoice; readonly replayId: number | undefined }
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

/** The Dummy row's value; says so when the chosen mode cannot act: a ghost stands in, or Playback has no clip. */
function dummyValueLabel(state: TrainingPanelState, hasClip: boolean): string {
  const label = DUMMY_MODE_LABELS[state.dummyMode];
  if (state.ghost !== 'off') return `${label} (the ghost replaces it)`;
  return state.dummyMode === 'playback' && !hasClip ? `${label} (no clip yet: record one)` : label;
}

/** Rows in display order: reset, infinite meter, dummy behaviour, hitboxes, inputs, ghost. */
export function trainingPanelRows(state: TrainingPanelState, hasClip = true): readonly TrainingPanelRow[] {
  return [
    { kind: 'action', id: 'reset', label: 'Reset position' },
    { kind: 'toggle', id: 'infiniteMeter', label: 'Infinite meter', on: state.infiniteMeter },
    {
      kind: 'choice',
      id: 'dummyMode',
      label: 'Dummy',
      value: state.dummyMode,
      valueLabel: dummyValueLabel(state, hasClip),
    },
    { kind: 'toggle', id: 'showHitboxes', label: 'Hitboxes', on: state.showHitboxes },
    { kind: 'toggle', id: 'showInputs', label: INPUT_DISPLAY_LABEL, on: state.showInputs },
    {
      kind: 'ghost',
      id: 'ghost',
      label: 'Ghost',
      value: state.ghost,
      valueLabel: ghostValueLabel(state),
      disabled: !state.ghostAvailable,
      ...(state.ghostAvailable ? {} : { note: GHOST_NONE_NOTE }),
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
      // One walk: Off, then each saved replay (newest first) as P1 then P2, then Off again.
      const ids: readonly (number | undefined)[] = state.ghostReplays.length > 0 ? state.ghostReplays.map((r) => r.id) : [undefined];
      const sides = ['p1', 'p2'] as const;
      const steps = [undefined, ...ids.flatMap((id) => sides.map((side) => ({ id, side })))];
      const cur = state.ghost === 'off' ? 0 : steps.findIndex((t) => t !== undefined && t.side === state.ghost && (t.id === state.ghostReplayId || (state.ghostReplayId === undefined && t.id === ids[0])));
      const next = steps[(Math.max(0, cur) + 1) % steps.length];
      if (!next) return { state: { ...state, ghost: 'off', ghostReplayId: undefined }, resetRequested: false };
      return { state: { ...state, ghost: next.side, ghostReplayId: next.id }, resetRequested: false };
    }
    case 'ghostOff':
      return { state: state.ghost === 'off' ? state : { ...state, ghost: 'off' }, resetRequested: false };
    case 'restoreGhost':
      return {
        state: state.ghost === action.ghost && state.ghostReplayId === action.replayId ? state : { ...state, ghost: action.ghost, ghostReplayId: action.replayId },
        resetRequested: false,
      };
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
  /** False when the move has no fixed length (a tide Super runs until it leaves the arena); shows n/a, and so does the total. */
  readonly activeKnown?: boolean;
  /** True when the recovery runs inside the active time (weather), so the total does not add it again. */
  readonly recoveryInActive?: boolean;
  /** Ticks from the cast until the move can be used again, when that is a cooldown of its own beyond the total (dash). */
  readonly nextAfter?: number;
}

/** Text for the readout line; `undefined` before any move has been thrown. Total = startup + active + recovery, less a recovery that overlaps the active time. */
export function frameDataText(fd: FrameData | undefined): string {
  if (!fd) return 'Last move: none';
  const ticks = (n: number, known: boolean | undefined): string => (known === false ? 'n/a' : `${String(n)}f`);
  const total = ticks(fd.startup + fd.active + (fd.recoveryInActive ? 0 : fd.recovery), fd.activeKnown !== false);
  const during = fd.recoveryInActive ? ' during Active' : '';
  const next = fd.nextAfter === undefined ? '' : `, next one after ${String(fd.nextAfter)}f`;
  return `Startup ${ticks(fd.startup, fd.startupKnown)} / Active ${ticks(fd.active, fd.activeKnown)} / Recovery ${String(fd.recovery)}f${during} (total ${total}${next})`;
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
      return Number.isFinite(action.ticks) && action.ticks >= 1 ? { phase: 'ready', ticks: action.ticks | 0 } : EMPTY_CLIP_SLOT;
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
      if (!Number.isFinite(slot.ticks) || slot.ticks < 1) return 'Dummy clip: none';
      return `Dummy clip: ${String(slot.ticks)}f (${(slot.ticks / TICKS_PER_SEC).toFixed(1)}s)`;
  }
}

/** Playback only makes sense with a clip, so the dummy falls back to Stand without one. */
export function effectiveDummyMode(mode: DummyMode, slot: ClipSlot): DummyMode {
  return mode === 'playback' && slot.phase !== 'ready' ? 'stand' : mode;
}
