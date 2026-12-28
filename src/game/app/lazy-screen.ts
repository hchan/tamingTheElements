import type { ScreenFactory } from '@ui/screens/screen';
import { navigateHash } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { notify } from '../platform/storage/notices';
import { retryLoad } from '../platform/retry-load';

/**
 * A route whose screen lives in its own chunk, loaded on first use. All visits share ONE load promise: its `then` callbacks run in
 * registration order, so every mount is followed by its own unmount before the next mount. (A fresh `import()` per visit gives
 * distinct promises with no ordering between them; the router mounts twice at boot for `?hero=`, and the late unmount of the first
 * visit then tore down the second visit's screen, leaving an empty menu.) A failed load (offline, or a newer deploy removed the
 * chunk) is tried once more at once (`retryLoad`); if that fails
 * too it says so in the notice banner, returns to the menu and is retried on the next visit.
 */
export function lazyScreen<M>(
  load: () => Promise<M>,
  label: string,
  mount: (m: M, c: HTMLElement) => void,
  unmount: (m: M) => void,
): ScreenFactory {
  let chunk: Promise<M> | undefined;
  return () => {
    chunk ??= retryLoad(load);
    const mine = chunk;
    let gone = false;
    return {
      mount: (c) => {
        mine.then(
          (m) => {
            try {
              mount(m, c);
            } catch {
              // The chunk stays cached, so a later visit can mount again.
              notify(`${label} could not open. Reload the page.`);
              try {
                unmount(m);
              } catch {
                // best effort: the screen never finished mounting
              }
              if (!gone) navigateHash('main');
              return;
            }
            // The router's own focusHeading ran before this chunk loaded; redo it unless the screen moved focus itself.
            const a = document.activeElement;
            if (!gone && (a === null || a === document.body)) focusHeading(c);
          },
          () => {
            if (chunk === mine) chunk = undefined;
            notify(`${label} could not load. Reload the page.`);
            if (!gone) navigateHash('main');
          },
        );
      },
      unmount: () => {
        gone = true;
        mine.then(
          (m) => {
            unmount(m);
          },
          () => undefined,
        );
      },
    };
  };
}
