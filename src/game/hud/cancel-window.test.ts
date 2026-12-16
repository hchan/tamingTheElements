import { describe, expect, it } from 'vitest';
import { CLOSED_WINDOW, CancelWindowTracker, LINK_WINDOW_TICKS, cancelWindowText } from './cancel-window';

describe('CancelWindowTracker', () => {
  it('is closed before any hit', () => {
    expect(new CancelWindowTracker().update(0, 5, 0)).toBe(CLOSED_WINDOW);
  });

  it('opens full on a hit and counts down', () => {
    const t = new CancelWindowTracker();
    t.update(0, 99, 0);
    expect(t.update(0, 100, 1)).toEqual({ open: true, left: LINK_WINDOW_TICKS, fraction: 1 });
    expect(t.update(0, 104, 1).left).toBe(LINK_WINDOW_TICKS - 4);
    expect(t.update(0, 110, 1)).toEqual({ open: true, left: 0, fraction: 0 });
  });

  it('closes after the window', () => {
    const t = new CancelWindowTracker();
    t.update(0, 100, 1);
    expect(t.update(0, 111, 1)).toBe(CLOSED_WINDOW);
  });

  it('a further hit in the combo reopens it', () => {
    const t = new CancelWindowTracker();
    t.update(0, 100, 1);
    t.update(0, 108, 1);
    expect(t.update(0, 109, 2).left).toBe(LINK_WINDOW_TICKS);
  });

  it('a new combo restarting at 1 reopens it, and a combo end clears it', () => {
    const t = new CancelWindowTracker();
    t.update(0, 100, 3);
    expect(t.update(0, 101, 1).left).toBe(LINK_WINDOW_TICKS);
    expect(t.update(0, 102, 0)).toBe(CLOSED_WINDOW);
  });

  it('keeps teams apart and honours a custom window', () => {
    const t = new CancelWindowTracker(4);
    t.update(1, 10, 1);
    expect(t.update(0, 11, 0)).toBe(CLOSED_WINDOW);
    expect(t.update(1, 12, 1)).toEqual({ open: true, left: 2, fraction: 0.5 });
    t.reset();
    expect(t.update(1, 12, 1).left).toBe(4);
  });
});

describe('cancelWindowText', () => {
  it('shows ticks left while open, nothing when closed', () => {
    expect(cancelWindowText({ open: true, left: 7, fraction: 0.7 })).toBe('Cancel 7');
    expect(cancelWindowText(CLOSED_WINDOW)).toBe('');
  });
});

describe('cancel window mutation probes (mutation-probe-hud-ui-1216)', () => {
  it('a zero-length window has fraction 0, not NaN', () => {
    const t = new CancelWindowTracker(0);
    expect(t.update(0, 10, 1)).toEqual({ open: true, left: 0, fraction: 0 });
  });
  it('an open window with 0 ticks left still reads "Cancel 0"', () => {
    expect(cancelWindowText({ open: true, left: 0, fraction: 0 })).toBe('Cancel 0');
  });
});
