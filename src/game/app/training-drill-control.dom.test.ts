import { describe, expect, it, vi } from 'vitest';
import { drillControl, type DrillControl } from './training-drill-control';
import { DRILLS, DrillTracker } from './training-drills';
import { DEFAULT_TRAINING_PANEL, type TrainingPanelState } from './training-panel-model';
import { trainingPanel } from './training-panel-view';
import type { TrainingSession } from './training-setup';

/** The real panel and tracker, wired as the Training page wires them. */
function rig(initial: Partial<TrainingPanelState> = {}, withSession = true) {
  const drills = new DrillTracker();
  const force = vi.fn<(on: boolean) => void>();
  const session = withSession ? ({ setForceHitStun: force } as unknown as TrainingSession) : undefined;
  const control: DrillControl = drillControl(drills, () => panel, () => session);
  const panel = trainingPanel({
    initial: { ...DEFAULT_TRAINING_PANEL, ...initial },
    onChange: (s) => { control.changed(s); },
    onReset: () => undefined,
    onDrillCycle: () => { control.cycle(); },
  });
  const status = (): string => panel.root.querySelector('[data-row=drillStatus]')?.textContent ?? '';
  const drill = (): string | undefined => drills.progress().drill?.id;
  const cycle = (n = 1): void => { for (let i = 0; i < n; i++) control.cycle(); };
  return { drills, force, control, panel, status, drill, cycle };
}

const chosen = { dummyMode: 'dashAway', ghost: 'p2', ghostAvailable: true, ghostReplayId: 5 } as const;

describe('drillControl.cycle', () => {
  it('walks every drill, sets its Dummy, shows it, then turns off', () => {
    const r = rig();
    for (const d of DRILLS) {
      r.cycle();
      expect(r.drill()).toBe(d.id);
      expect(r.panel.state().dummyMode).toBe(d.dummy);
      expect(r.status()).toContain(d.label);
      expect(r.force).toHaveBeenLastCalledWith(d.forceHitStun === true);
    }
    r.cycle();
    expect(r.drill()).toBeUndefined();
    expect(r.status()).toBe('Drill: off');
    expect(r.force).toHaveBeenLastCalledWith(false);
  });

  it('gives back the Dummy and ghost chosen before the drills, on every round', () => {
    const r = rig(chosen);
    for (let round = 0; round < 2; round++) {
      r.cycle();
      expect(r.panel.state().ghost).toBe('off');
      r.cycle(DRILLS.length);
      expect(r.panel.state()).toMatchObject({ dummyMode: 'dashAway', ghost: 'p2', ghostReplayId: 5 });
    }
  });

  it('starts each drill with clean progress and works before the session has loaded', () => {
    const r = rig({}, false);
    r.cycle();
    r.drills.record({ hits: 3 } as Parameters<DrillTracker['record']>[0]);
    expect(r.drills.progress().clears).toBe(1);
    r.cycle();
    expect(r.drills.progress()).toMatchObject({ best: 0, clears: 0 });
    expect(r.force).not.toHaveBeenCalled();
  });
});

describe('drillControl.changed', () => {
  it('does nothing with no drill, or for a change the drill does not care about', () => {
    const r = rig();
    r.control.changed({ ...DEFAULT_TRAINING_PANEL, dummyMode: 'counter' });
    expect(r.force).not.toHaveBeenCalled();
    r.cycle();
    r.force.mockClear();
    r.panel.dispatch({ type: 'toggleShowHitboxes' });
    expect(r.drill()).toBe('standing3');
    expect(r.force).not.toHaveBeenCalled();
  });

  it('ends the drill on a Dummy picked by hand and keeps that pick', () => {
    const r = rig(chosen);
    r.cycle(2);
    r.panel.dispatch({ type: 'setDummyMode', mode: 'counter' });
    expect(r.drill()).toBeUndefined();
    expect(r.status()).toBe('Drill: off');
    expect(r.force).toHaveBeenLastCalledWith(false);
    expect(r.panel.state().dummyMode).toBe('counter');
    expect(r.control.leaving()).toBeUndefined();
  });

  it('ends the drill on a ghost picked by hand, keeping the ghost and giving the Dummy back', () => {
    const r = rig(chosen);
    r.cycle(3); // the guard drill, so giving the Dummy back shows
    r.panel.dispatch({ type: 'cycleGhost' });
    expect(r.drill()).toBeUndefined();
    expect(r.panel.state().ghost).not.toBe('off');
    expect(r.panel.state().dummyMode).toBe('dashAway');
  });

  it('after a hand pick, the next drill borrows from the new choice', () => {
    const r = rig();
    r.cycle();
    r.panel.dispatch({ type: 'setDummyMode', mode: 'guardAfterHit' });
    r.cycle();
    expect(r.drill()).toBe('standing3');
    r.cycle(DRILLS.length);
    expect(r.panel.state().dummyMode).toBe('guardAfterHit');
  });
});

describe('drillControl.leaving', () => {
  it('has nothing to keep without a drill, before or after one', () => {
    const r = rig();
    expect(r.control.leaving()).toBeUndefined();
    r.cycle(DRILLS.length + 1);
    expect(r.control.leaving()).toBeUndefined();
  });

  it('keeps the player Dummy with the current other options, as often as asked', () => {
    const r = rig({ dummyMode: 'dashAway' });
    r.cycle(3);
    r.panel.dispatch({ type: 'toggleInfiniteMeter' });
    const left = r.control.leaving();
    expect(left).toMatchObject({ dummyMode: 'dashAway', infiniteMeter: true });
    expect(r.control.leaving()).toEqual(left);
    expect(r.panel.state().dummyMode).toBe('guard'); // asking does not change the panel
    expect(r.drill()).toBe('guardBreak');
  });
});
