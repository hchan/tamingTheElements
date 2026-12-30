// @vitest-environment happy-dom
// The tester panel opened over a fight (badge or pause screen) must not draw the page again: that throws the fight away
// (tester-panel-keeps-the-fight-1230).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog } from '@game/a11y/pause-dialog';
import { navigateHash } from '@ui/dom';
import { defaultScreens, startRouter } from '@ui/router';
import { createLocalSaveStore } from '@game/platform/storage/local-save-store';
import { createMemoryStorage } from '@game/platform/storage/save-store';
import { TesterSession, createTesterStore } from '@game/platform/tester/session';
import { installTesterUi, requestOpenTesterPanel } from '@ui/tester/install';
import { closeTesterPanel } from '@ui/tester/panel';

let stops: (() => void)[] = [];

afterEach(() => {
  closeTesterPanel();
  for (const s of stops.reverse()) s();
  stops = [];
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

/** A route that is a fight: its pause screen is on the page while it is mounted, as the Arena's is. */
async function fight(): Promise<{ session: TesterSession; ended: () => number }> {
  window.location.hash = '';
  const host = document.createElement('main');
  document.body.append(host);
  const real = createMemoryStorage();
  const session = new TesterSession(undefined, real);
  session.enable();
  let ended = 0;
  stops.push(installTesterUi({ session, store: createTesterStore(createLocalSaveStore(real, () => 7), session, () => 7), now: () => 7 }));
  stops.push(
    startRouter(host, {
      ...defaultScreens(),
      arcade: () => {
        let dialog: ReturnType<typeof createPauseDialog> | undefined;
        return {
          mount: () => { dialog = createPauseDialog({ onResume: () => undefined }); },
          unmount: () => { ended++; dialog?.destroy(); },
        };
      },
    }),
  );
  navigateHash('arcade');
  await vi.waitFor(() => { expect(document.getElementById('pauseOverlay')).not.toBeNull(); });
  await new Promise<void>((resolve) => { setTimeout(resolve, 100); });
  const before = ended;
  return { session, ended: () => ended - before };
}

const ACTIONS = ['#tester-full-cheat', '#tester-opt-keepProgress', '#tester-opt-godMode', '#testerClose', '#testerOff'] as const;

describe('the tester panel over a fight', () => {
  it.each(Array.from({ length: 12 }, (_, i) => i + 1))('keeps the fight through any clicks (seed %i)', async (seed) => {
    vi.stubGlobal('confirm', () => true);
    const f = await fight();
    let s = seed;
    const done: string[] = [];
    for (let i = 0; i < 6; i++) {
      s = (s * 48271) % 2147483647;
      f.session.enable();
      requestOpenTesterPanel();
      const pick = ACTIONS[s % ACTIONS.length] as string;
      const control = document.querySelector<HTMLElement>(pick);
      expect(control, pick).not.toBeNull();
      control?.click();
      done.push(pick);
      // The save edits are asynchronous.
      await new Promise<void>((resolve) => { setTimeout(resolve, 100); });
      expect(f.ended(), done.join(' ')).toBe(0);
    }
  });
});
