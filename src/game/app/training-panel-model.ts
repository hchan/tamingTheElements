import { DUMMY_MODES, type DummyMode } from './training-dummy';

/** The practice options the panel edits. Pure data: wiring to the sim and the menu lives elsewhere. */
export interface TrainingPanelState {
  readonly dummyMode: DummyMode;
  readonly infiniteMeter: boolean;
  /** Render-only hitbox and hurtbox overlay (src/game/fx/hitbox-overlay.ts). */
  readonly showHitboxes: boolean;
  /** Live recent-commands chips (src/game/app/input-display.ts). */
  readonly showInputs: boolean;
}

export const DEFAULT_TRAINING_PANEL: TrainingPanelState = {
  dummyMode: 'stand',
  infiniteMeter: false,
  showHitboxes: false,
  showInputs: true,
};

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
    };

export type TrainingPanelAction =
  | { readonly type: 'reset' }
  | { readonly type: 'toggleInfiniteMeter' }
  | { readonly type: 'toggleShowHitboxes' }
  | { readonly type: 'toggleShowInputs' }
  | { readonly type: 'cycleDummyMode'; readonly step?: 1 | -1 }
  | { readonly type: 'setDummyMode'; readonly mode: DummyMode };

export const DUMMY_MODE_LABELS: Readonly<Record<DummyMode, string>> = {
  stand: 'Stand',
  guard: 'Guard',
  guardAfterHit: 'Guard after hit',
  counter: 'Counter',
  dashAway: 'Dash away',
  playback: 'Playback',
};

/** Rows in display order: reset, infinite meter, dummy behaviour. */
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
  ];
}

export interface TrainingPanelResult {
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

export type ClipSlotAction =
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
