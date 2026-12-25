import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog, isPauseDialogOpen, PAUSE_OVERLAY_ID } from '../a11y/pause-dialog';
import { leaveOnEscape } from '@ui/screens/tutorial-overlay';

let off: (() => void) | undefined;
afterEach(() => {
  off?.();
  document.body.replaceChildren();
});

const esc = (init: KeyboardEventInit = {}): void => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, ...init }));
};

function backdrop(hidden: boolean): void {
  const b = document.createElement('div');
  b.id = PAUSE_OVERLAY_ID;
  b.hidden = hidden;
  document.body.append(b);
}

describe('tutorial Escape and the pause dialog', () => {
  it('does not leave while the pause backdrop is shown', () => {
    const onLeave = vi.fn();
    off = leaveOnEscape(document, onLeave, isPauseDialogOpen);
    backdrop(false);
    esc();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('still leaves when the backdrop is absent or hidden', () => {
    const onLeave = vi.fn();
    off = leaveOnEscape(document, onLeave, isPauseDialogOpen);
    esc();
    expect(onLeave).toHaveBeenCalledTimes(1);
    backdrop(true);
    esc();
    expect(onLeave).toHaveBeenCalledTimes(2);
  });

  it('ignores a handled or repeated Escape', () => {
    const onLeave = vi.fn();
    document.addEventListener('keydown', (e) => { e.preventDefault(); }, { once: true });
    off = leaveOnEscape(document, onLeave);
    esc();
    esc({ repeat: true });
    expect(onLeave).not.toHaveBeenCalled();
  });

  // The lesson's listener is added before the fight's pause dialog exists, so it sees the key first.
  it('the Escape that leaves does not also pause the fight being closed', () => {
    const onPause = vi.fn();
    const onLeave = vi.fn();
    off = leaveOnEscape(document, onLeave, isPauseDialogOpen);
    const dialog = createPauseDialog({ onPause, onResume: () => undefined });
    esc();
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(onPause).not.toHaveBeenCalled();
    dialog.destroy();
  });
});
