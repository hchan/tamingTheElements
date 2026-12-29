import {
  applyTrainingPanelAction,
  clipSlotText,
  type ClipSlot,
  EMPTY_CLIP_SLOT,
  frameDataText,
  type FrameData,
  trainingPanelRows,
  type TrainingPanelAction,
  type TrainingPanelRow,
  type TrainingPanelState,
} from './training-panel-model';
import { comboText, type ComboReadout } from './training-combo';
import { drillText, type DrillProgress } from './training-drills';
import { el, writeWords } from '@ui/dom';
import { abilityNameOfSprite } from '../hud/kit-names';

interface TrainingPanelHandle {
  readonly root: HTMLElement;
  /** Current options; read by the training scene on change. */
  state(): TrainingPanelState;
  /** Apply an action as a button press would (keyboard shortcuts reuse this). */
  dispatch(action: TrainingPanelAction): void;
  /** Show the phases of the last move of `team` (0 the player, 1 the foe; `label` names the move). */
  setFrameData(fd: (FrameData & { readonly label?: string }) | undefined, team?: number): void;
  /** Show the Assist frame-data row for the player's hero (undefined hides it, as `assistFrameData` is while assists are off). */
  setAssistFrameData(fd: FrameData | undefined): void;
  /** Show the Team hyper frame-data row (undefined hides it, as `teamHyperFrameData` is while the feature is off). */
  setTeamHyperFrameData(fd: FrameData | undefined): void;
  /** Show the live or last finished combo (undefined clears it). */
  setCombo(c: ComboReadout | undefined): void;
  /** Show the dash-cancel window text ("Cancel 7"; empty clears it). Re-renders only when the text changes. */
  setCancel(text: string): void;
  /** Show the dummy clip slot (only rendered when `onClipRequest` was given). */
  setClipSlot(slot: ClipSlot): void;
  /** Show the combo drill status (only rendered when `onDrillCycle` was given). */
  setDrill(p: DrillProgress): void;
}

export type ClipRequest = 'record' | 'stop' | 'clear';

export interface TrainingPanelOptions {
  readonly initial: TrainingPanelState;
  readonly onChange: (state: TrainingPanelState) => void;
  readonly onReset: () => void;
  /** Presence enables the clip rows; the caller owns the recorder and answers with `setClipSlot`. */
  readonly onClipRequest?: (request: ClipRequest) => void;
  /** Presence enables the Drill row; the caller owns the tracker and answers with `setDrill`. */
  readonly onDrillCycle?: () => void;
}

const pressAction = (row: TrainingPanelRow): TrainingPanelAction =>
  row.kind === 'action' ? { type: 'reset' } : row.kind === 'toggle' ? { type: row.id === 'showHitboxes' ? 'toggleShowHitboxes' : row.id === 'showInputs' ? 'toggleShowInputs' : 'toggleInfiniteMeter' } : row.kind === 'ghost' ? { type: 'cycleGhost' } : { type: 'cycleDummyMode' };

const rowText = (row: TrainingPanelRow): string =>
  row.kind === 'action' ? row.label : row.kind === 'toggle' ? `${row.label}: ${row.on ? 'On' : 'Off'}` : row.kind === 'ghost' && row.note ? `${row.label}: ${row.note}` : `${row.label}: ${row.valueLabel}`;

/** Clip status line plus Record/Stop and Clear buttons; none without a request callback. */
export function clipRowsFor(clip: ClipSlot, request?: (request: ClipRequest) => void): HTMLElement[] {
  if (!request) return [];
  const p = el('div', 'trainingClip', clipSlotText(clip));
  p.dataset.row = 'clipStatus';
  p.setAttribute('role', 'status');
  const toggle = clip.phase === 'recording'
    ? { id: 'clipStop', label: 'Stop recording' }
    : { id: 'clipRecord', label: 'Record dummy' };
  const buttons = [toggle, ...(clip.phase === 'ready' ? [{ id: 'clipClear', label: 'Clear clip' }] : [])].map((c) => {
    const b = el('button', 'trainingRow', c.label);
    b.type = 'button';
    b.dataset.row = c.id;
    // Read at click time: patchRows keeps one element for Record and Stop.
    b.addEventListener('click', () => { request(b.dataset.row === 'clipStop' ? 'stop' : b.dataset.row === 'clipClear' ? 'clear' : 'record'); });
    return b;
  });
  return [p, ...buttons];
}

/** Drill status line and the button that cycles to the next drill; none without a callback. */
function drillRowsFor(p: DrillProgress, cycle?: () => void): HTMLElement[] {
  if (!cycle) return [];
  const status = el('div', 'trainingCombo', drillText(p));
  status.dataset.row = 'drillStatus';
  status.setAttribute('role', 'status');
  const b = el('button', 'trainingRow', 'Next drill');
  b.type = 'button';
  b.dataset.row = 'drillCycle';
  b.addEventListener('click', () => { cycle(); });
  return [status, b];
}

function comboLine(combo: ComboReadout | undefined): HTMLElement {
  const p = el('div', 'trainingCombo', comboText(combo));
  p.dataset.row = 'combo';
  p.setAttribute('role', 'status');
  return p;
}

function cancelLine(text: string): HTMLElement {
  const p = el('div', 'trainingCombo', text);
  p.dataset.row = 'cancel'; // a per-tick countdown: not a live region
  return p;
}

function frameLine(fd: (FrameData & { readonly label?: string }) | undefined, row: string, who: string): HTMLElement {
  const text = frameDataText(fd);
  const p = el('div', 'trainingFrameData', fd?.label ? `${who}${abilityNameOfSprite(fd.label) ?? fd.label}: ${text}` : `${who}${text}`);
  p.dataset.row = row;
  p.setAttribute('role', 'status');
  return p;
}

function assistLine(fd: FrameData): HTMLElement {
  const p = el('div', 'trainingFrameData', `Assist: ${frameDataText(fd)}`);
  p.dataset.row = 'frameDataAssist';
  p.setAttribute('role', 'status');
  return p;
}

function teamHyperLine(fd: FrameData): HTMLElement {
  const p = el('div', 'trainingFrameData', `Team hyper: ${frameDataText(fd)}`);
  p.dataset.row = 'frameDataTeamHyper';
  p.setAttribute('role', 'status');
  return p;
}

const keyOf = (n: Element): string => {
  const row = n.getAttribute('data-row') ?? '';
  return row === 'clipStop' ? 'clipRecord' : row;
};

/**
 * Shows `next`, keeping the elements already on screen for the same row: keyboard focus stays where it is and the status
 * lines are announced when their text changes (a freshly inserted live region is not).
 */
function patchRows(root: HTMLElement, next: readonly HTMLElement[]): void {
  const old = new Map([...root.children].map((c) => [keyOf(c), c]));
  const rows = next.map((n) => {
    const o = old.get(keyOf(n));
    if (!o) {
      writeWords(n, n.textContent); // remembered, so a later paint does not have to read the page
      return n;
    }
    for (const a of o.getAttributeNames()) if (!n.hasAttribute(a)) o.removeAttribute(a);
    for (const a of n.getAttributeNames()) if (o.getAttribute(a) !== n.getAttribute(a)) o.setAttribute(a, n.getAttribute(a) ?? '');
    writeWords(o, n.textContent);
    return o;
  });
  const focused = root.contains(document.activeElement) ? document.activeElement : null;
  for (const c of [...root.children]) if (!rows.includes(c) && !c.hasAttribute('data-keep')) c.remove();
  // A row already in place is never moved: moving a focused element drops its focus.
  rows.forEach((n, i) => { if (root.children[i] !== n) root.insertBefore(n, root.children[i] ?? null); });
  // Only "Clear clip" can vanish under the focus: hand it to the Record button.
  if (focused && !focused.isConnected) root.querySelector<HTMLElement>('[data-row=clipRecord]')?.focus();
}

export const TRAINING_PANEL_ID = 'trainingPanel';

/** DOM view of the training panel model: one button per row, re-labelled after each press. */
export function trainingPanel(o: TrainingPanelOptions): TrainingPanelHandle {
  const root = el('div', 'trainingPanel');
  root.id = TRAINING_PANEL_ID;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Training options');
  // A click must not leave a button focused: Space and Enter are attacks in the fight above, and would press it again.
  root.addEventListener('mousedown', (e) => { if ((e.target as Element).closest('button')) e.preventDefault(); });
  let state = o.initial;
  let frameData: (FrameData & { readonly label?: string }) | undefined;
  let foeFrameData: (FrameData & { readonly label?: string }) | undefined;
  let assistFd: FrameData | undefined;
  let teamHyperFd: FrameData | undefined;
  let combo: ComboReadout | undefined;
  let cancel = '';
  let clip: ClipSlot = EMPTY_CLIP_SLOT;
  let drill: DrillProgress = { drill: undefined, best: 0, clears: 0 };

  function render(): void {
    patchRows(root, [
      ...trainingPanelRows(state, !o.onClipRequest || clip.phase === 'ready').map((row) => {
        const b = el('button', 'trainingRow', rowText(row));
        b.type = 'button';
        b.dataset.row = row.id;
        if (row.kind === 'toggle') b.setAttribute('aria-pressed', String(row.on));
        if (row.kind === 'ghost' && row.disabled) {
          b.disabled = true;
          if (row.note) b.title = row.note;
        }
        b.addEventListener('click', () => { dispatch(pressAction(row)); });
        return b;
      }),
      frameLine(frameData, 'frameData', ''),
      ...(foeFrameData ? [frameLine(foeFrameData, 'frameDataFoe', 'Foe ')] : []),
      ...(assistFd ? [assistLine(assistFd)] : []),
      ...(teamHyperFd ? [teamHyperLine(teamHyperFd)] : []),
      comboLine(combo),
      cancelLine(cancel),
      ...clipRowsFor(clip, o.onClipRequest),
      ...drillRowsFor(drill, o.onDrillCycle),
    ]);
  }

  function dispatch(action: TrainingPanelAction): void {
    const r = applyTrainingPanelAction(state, action);
    const changed = r.state !== state;
    state = r.state;
    if (changed) o.onChange(state);
    if (r.resetRequested) o.onReset();
    render();
  }

  render();
  return {
    root,
    state: () => state,
    dispatch,
    setFrameData(fd, team = 0) {
      if (team === 0) frameData = fd;
      else foeFrameData = fd;
      render();
    },
    setAssistFrameData(fd) {
      assistFd = fd;
      render();
    },
    setTeamHyperFrameData(fd) {
      teamHyperFd = fd;
      render();
    },
    setCombo(c) {
      combo = c;
      render();
    },
    setCancel(text) {
      if (text === cancel) return;
      cancel = text;
      render();
    },
    setClipSlot(slot) {
      clip = slot;
      render();
    },
    setDrill(p) {
      drill = p;
      render();
    },
  };
}
