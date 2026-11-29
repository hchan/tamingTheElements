import { DUMMY_MODES, type DummyMode } from './training-dummy';

/** The practice options the panel edits. Pure data: wiring to the sim and the menu lives elsewhere. */
export interface TrainingPanelState {
  readonly dummyMode: DummyMode;
  readonly infiniteMeter: boolean;
  /** Render-only hitbox and hurtbox overlay (src/game/fx/hitbox-overlay.ts). */
  readonly showHitboxes: boolean;
}

export const DEFAULT_TRAINING_PANEL: TrainingPanelState = {
  dummyMode: 'stand',
  infiniteMeter: false,
  showHitboxes: false,
};

export type TrainingPanelRow =
  | { readonly kind: 'action'; readonly id: 'reset'; readonly label: string }
  | {
      readonly kind: 'toggle';
      readonly id: 'infiniteMeter' | 'showHitboxes';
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
}

/** Text for the readout line; `undefined` before any move has been thrown. Total = startup + active + recovery. */
export function frameDataText(fd: FrameData | undefined): string {
  if (!fd) return 'Last move: none';
  const total = fd.startup + fd.active + fd.recovery;
  return `Startup ${String(fd.startup)}f / Active ${String(fd.active)}f / Recovery ${String(fd.recovery)}f (total ${String(total)}f)`;
}
