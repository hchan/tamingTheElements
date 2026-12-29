import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DUMMY_MODES } from './training-dummy';
import {
  DEFAULT_TRAINING_PANEL,
  DUMMY_MODE_LABELS,
  EMPTY_CLIP_SLOT,
  applyClipSlotAction,
  applyTrainingPanelAction,
  clipSlotText,
  effectiveDummyMode,
  frameDataText,
  GHOST_NONE_NOTE,
  ghostReplayLabel,
  trainingPanelRows,
} from './training-panel-model';

// The expected dates are UTC ones; the label shows the local day (ghost-label-local-day.test.ts).
beforeAll(() => { vi.stubEnv('TZ', 'UTC'); });
afterAll(() => { vi.unstubAllEnvs(); });

describe('training panel model', () => {
  it('lists reset, infinite meter, dummy in order', () => {
    const rows = trainingPanelRows(DEFAULT_TRAINING_PANEL);
    expect(rows.map((r) => r.id)).toEqual(['reset', 'infiniteMeter', 'dummyMode', 'showHitboxes', 'showInputs', 'ghost']);
    expect(rows[2]).toMatchObject({ value: 'stand', valueLabel: 'Stand' });
  });

  it('has a label for every dummy mode', () => {
    expect(DUMMY_MODES.map((m) => DUMMY_MODE_LABELS[m])).toEqual(['Stand', 'Guard', 'Guard after hit', 'Counter', 'Dash away', 'Playback']);
  });

  it('reset requests a reset and keeps options', () => {
    const s = { dummyMode: 'guard', infiniteMeter: true, showHitboxes: false, showInputs: true, ghost: 'off', ghostAvailable: false, ghostReplays: [], ghostReplayId: undefined } as const;
    expect(applyTrainingPanelAction(s, { type: 'reset' })).toEqual({
      state: s,
      resetRequested: true,
    });
  });

  it('toggles infinite meter', () => {
    const r = applyTrainingPanelAction(DEFAULT_TRAINING_PANEL, { type: 'toggleInfiniteMeter' });
    expect(r.state.infiniteMeter).toBe(true);
    expect(trainingPanelRows(r.state)[1]).toMatchObject({ on: true });
    expect(r.resetRequested).toBe(false);
  });

  it('cycles dummy modes forwards and backwards with wrap', () => {
    let s = DEFAULT_TRAINING_PANEL;
    s = applyTrainingPanelAction(s, { type: 'cycleDummyMode', step: -1 }).state;
    expect(s.dummyMode).toBe('playback');
    s = applyTrainingPanelAction(s, { type: 'cycleDummyMode' }).state;
    expect(s.dummyMode).toBe('stand');
    s = applyTrainingPanelAction(s, { type: 'cycleDummyMode' }).state;
    expect(s.dummyMode).toBe('guard');
  });

  it('sets a dummy mode directly', () => {
    expect(
      applyTrainingPanelAction(DEFAULT_TRAINING_PANEL, { type: 'setDummyMode', mode: 'counter' })
        .state.dummyMode,
    ).toBe('counter');
  });

  it('toggles the hitbox overlay', () => {
    const r = applyTrainingPanelAction(DEFAULT_TRAINING_PANEL, { type: 'toggleShowHitboxes' });
    expect(r.state.showHitboxes).toBe(true);
    expect(trainingPanelRows(r.state)[3]).toMatchObject({ id: 'showHitboxes', on: true });
  });

  it('toggles the live input display (on by default)', () => {
    expect(DEFAULT_TRAINING_PANEL.showInputs).toBe(true);
    const r = applyTrainingPanelAction(DEFAULT_TRAINING_PANEL, { type: 'toggleShowInputs' });
    expect(r.state.showInputs).toBe(false);
    expect(trainingPanelRows(r.state)[4]).toMatchObject({ id: 'showInputs', on: false });
  });

  it('formats frame data of the last move', () => {
    expect(frameDataText(undefined)).toBe('Last move: none');
    expect(frameDataText({ startup: 4, active: 3, recovery: 12 })).toBe(
      'Startup 4f / Active 3f / Recovery 12f (total 19f)',
    );
    expect(frameDataText({ startup: 0, active: 3, recovery: 12, startupKnown: false })).toBe(
      'Startup n/a / Active 3f / Recovery 12f (total 15f)',
    );
  });
});

describe('dummy clip slot', () => {
  it('records then stores the clip length', () => {
    const rec = applyClipSlotAction(EMPTY_CLIP_SLOT, { type: 'startRecording' });
    expect(clipSlotText(rec)).toBe('Dummy clip: recording...');
    const ready = applyClipSlotAction(rec, { type: 'stopRecording', ticks: 75 });
    expect(ready).toEqual({ phase: 'ready', ticks: 75 });
    expect(clipSlotText(ready)).toBe('Dummy clip: 75f (1.5s)');
  });

  it('never shows NaN or Infinity for a non-finite clip length', () => {
    const rec = applyClipSlotAction(EMPTY_CLIP_SLOT, { type: 'startRecording' });
    for (const ticks of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(applyClipSlotAction(rec, { type: 'stopRecording', ticks })).toBe(EMPTY_CLIP_SLOT);
      expect(clipSlotText({ phase: 'ready', ticks })).toBe('Dummy clip: none');
    }
  });

  it('ignores stop when not recording and empties on zero ticks', () => {
    expect(applyClipSlotAction(EMPTY_CLIP_SLOT, { type: 'stopRecording', ticks: 9 })).toBe(EMPTY_CLIP_SLOT);
    const rec = applyClipSlotAction(EMPTY_CLIP_SLOT, { type: 'startRecording' });
    expect(applyClipSlotAction(rec, { type: 'stopRecording', ticks: 0 })).toEqual(EMPTY_CLIP_SLOT);
  });

  it('clear and re-record drop the old clip; playback needs a clip', () => {
    const ready = { phase: 'ready', ticks: 10 } as const;
    expect(applyClipSlotAction(ready, { type: 'clear' })).toEqual(EMPTY_CLIP_SLOT);
    expect(applyClipSlotAction(ready, { type: 'startRecording' })).toEqual({ phase: 'recording' });
    expect(effectiveDummyMode('playback', EMPTY_CLIP_SLOT)).toBe('stand');
    expect(effectiveDummyMode('playback', ready)).toBe('playback');
    expect(effectiveDummyMode('guard', EMPTY_CLIP_SLOT)).toBe('guard');
  });

  it('ghost row is disabled with a note until a replay is saved', () => {
    const row = trainingPanelRows(DEFAULT_TRAINING_PANEL)[5];
    expect(row).toMatchObject({ id: 'ghost', valueLabel: 'Off', disabled: true, note: GHOST_NONE_NOTE });
    expect(applyTrainingPanelAction(DEFAULT_TRAINING_PANEL, { type: 'cycleGhost' }).state.ghost).toBe('off');
  });

  it('ghost row cycles Off, P1, P2 once a replay exists and falls back to Off when it is gone', () => {
    let s = applyTrainingPanelAction(DEFAULT_TRAINING_PANEL, { type: 'setGhostAvailable', available: true }).state;
    expect(trainingPanelRows(s)[5]).toMatchObject({ disabled: false, valueLabel: 'Off' });
    s = applyTrainingPanelAction(s, { type: 'cycleGhost' }).state;
    expect(trainingPanelRows(s)[5]).toMatchObject({ value: 'p1', valueLabel: 'Newest P1' });
    s = applyTrainingPanelAction(s, { type: 'cycleGhost' }).state;
    expect(s.ghost).toBe('p2');
    s = applyTrainingPanelAction(s, { type: 'cycleGhost' }).state;
    expect(s.ghost).toBe('off');
    s = applyTrainingPanelAction({ ...s, ghost: 'p2' }, { type: 'setGhostAvailable', available: false }).state;
    expect(s.ghost).toBe('off');
  });

  it('one ghost row walks Off, then P1 and P2 of each saved replay, newest first, then Off', () => {
    const replays = [{ id: 7, savedAt: 2_000_000_000_000 }, { id: 3, savedAt: 1_000_000_000_000 }];
    let s = applyTrainingPanelAction(DEFAULT_TRAINING_PANEL, { type: 'setGhostReplays', replays }).state;
    expect(s).toMatchObject({ ghostAvailable: true, ghostReplayId: undefined, ghost: 'off' });
    expect(trainingPanelRows(s).filter((r) => r.kind === 'ghost')).toHaveLength(1);
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      s = applyTrainingPanelAction(s, { type: 'cycleGhost' }).state;
      seen.push((trainingPanelRows(s)[5] as { valueLabel: string }).valueLabel);
    }
    expect(seen).toEqual(['Newest (2033‑05‑18) P1', 'Newest (2033‑05‑18) P2', 'Replay 2 of 2 (2001‑09‑09) P1', 'Replay 2 of 2 (2001‑09‑09) P2', 'Off']);
    expect(s).toMatchObject({ ghost: 'off', ghostReplayId: undefined });
  });

  it('the ghost label date uses non-breaking hyphens so it cannot wrap mid-date', () => {
    const label = ghostReplayLabel([{ id: 7, savedAt: 2_000_000_000_000 }], undefined);
    const date = /\(([^)]*)\)/.exec(label)?.[1] ?? '';
    expect(date).toBe('2033\u201105\u201118');
    expect(date).not.toContain('-');
  });

  it('a picked replay overrides the default and a pick that disappears falls back to the newest', () => {
    const replays = [{ id: 7, savedAt: 2_000_000_000_000 }, { id: 3, savedAt: 1_000_000_000_000 }];
    let s = applyTrainingPanelAction(DEFAULT_TRAINING_PANEL, { type: 'setGhostReplays', replays }).state;
    s = { ...s, ghost: 'p2', ghostReplayId: 3 };
    expect(trainingPanelRows(s)[5]).toMatchObject({ valueLabel: 'Replay 2 of 2 (2001‑09‑09) P2', disabled: false });
    s = applyTrainingPanelAction(s, { type: 'setGhostReplays', replays: [replays[0] as (typeof replays)[number]] }).state;
    expect(s.ghostReplayId).toBeUndefined();
    s = applyTrainingPanelAction(s, { type: 'setGhostReplays', replays: [] }).state;
    expect(s).toMatchObject({ ghostAvailable: false, ghost: 'off' });
    expect(trainingPanelRows(s)[5]).toMatchObject({ disabled: true, note: GHOST_NONE_NOTE });
  });
});
