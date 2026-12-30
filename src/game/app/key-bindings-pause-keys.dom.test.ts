// @vitest-environment happy-dom
/** The Fixed keys pause row must not limit Escape to the open dialog: it also pauses a local fight. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog } from '../a11y/pause-dialog';
import { KEY_BINDINGS } from '@ui/screens/key-bindings';

afterEach(() => {
  document.body.replaceChildren();
});

describe('the Fixed keys pause row', () => {
  it('names Escape without limiting it to the pause dialog, since Escape opens the pause in a fight', () => {
    const onPause = vi.fn();
    createPauseDialog({ onPause, onResume: () => undefined });
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(onPause).toHaveBeenCalledOnce();
    const row = KEY_BINDINGS.find((b) => b.action === 'Toggle Pause');
    expect(row?.keys).toContain('ESCAPE');
  });
});
