import type { ScreenFactory } from '@ui/screens/screen';
import { replaceHash } from '@ui/dom';
import { focusHeading } from '@ui/keyboard';
import { loadingPage } from '@ui/screens/loading-page';
import { notify, withdraw } from '../platform/storage/notices';
import { retryLoad } from '../platform/retry-load';

/**
 * A route whose screen lives in its own chunk, loaded on first use. All visits share ONE load promise: its `then` callbacks run in
 * registration order, so a visit's mount and unmount both run before the next visit's mount. (A fresh `import()` per visit gives
 * distinct promises with no ordering between them; the router mounts twice at boot for `?hero=`, and the late unmount of the first
 * visit then tore down the second visit's screen, leaving an empty menu.) A failed load (offline, or a newer deploy removed the
 * chunk) is tried once more at once (`retryLoad`); if that fails
 * too it says so in the notice banner,
 * returns to the menu (taking over the history entry, so Back does not bounce off it) and is retried on the next visit.
 * A screen left before its chunk arrived is never built. While the chunk is slow to arrive the page says so, with a way `back`.
 */
export function lazyScreen<M>(
  load: () => Promise<M>,
  label: string,
  mount: (m: M, c: HTMLElement) => void,
  unmount: (m: M) => void,
  back: () => string = () => '#main',
): ScreenFactory {
  let chunk: Promise<M> | undefined;
  /** This route's failure notices still standing: a later visit that opens takes them back. */
  const said = new Set<string>();
  const complain = (message: string): void => {
    said.add(message);
    notify(message);
  };
  return () => {
    chunk ??= retryLoad(load);
    const mine = chunk;
    let gone = false;
    let mounted = false;
    let stopLoading = (): void => undefined;
    return {
      mount: (c) => {
        stopLoading = loadingPage(c, back());
        mine.then(
          (m) => {
            // Left while its code was loading (Back twice in a hurry): building it now would draw over the screen the player
            // is on and take its keyboard focus.
            if (gone) return;
            stopLoading();
            mounted = true;
            try {
              mount(m, c);
            } catch {
              // The chunk stays cached, so a later visit can mount again.
              complain(`${label} could not open. Reload the page.`);
              try {
                unmount(m);
              } catch {
                // best effort: the screen never finished mounting
              }
              replaceHash('main');
              return;
            }
            for (const message of said) withdraw(message);
            said.clear();
            // The router's own focusHeading ran before this chunk loaded; redo it unless the screen moved focus itself.
            const a = document.activeElement;
            if (a === null || a === document.body) focusHeading(c);
          },
          () => {
            if (chunk === mine) chunk = undefined;
            stopLoading();
            complain(`${label} could not load. Reload the page.`);
            if (!gone) replaceHash('main');
          },
        );
      },
      unmount: () => {
        gone = true;
        stopLoading();
        mine.then(
          (m) => {
            if (mounted) unmount(m);
          },
          () => undefined,
        );
      },
    };
  };
}
