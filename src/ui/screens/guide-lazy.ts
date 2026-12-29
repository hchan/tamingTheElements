import { replaceHash } from '../dom';
import { focusHeading } from '../keyboard';
import { loadingPage } from './loading-page';
import { notify, withdraw } from '../../game/platform/storage/notices';
import { retryLoad } from '../../game/platform/retry-load';
import type { Screen } from './screen';

const NOT_LOADED = 'Guide could not load. Reload the page.';
/** The notice above is standing: a later visit that opens takes it back. */
let complained = false;

/**
 * The Guide route as a thin lazy shell: the screen (and the core data it reads) loads as its own chunk the first time it is opened,
 * so the menu entry chunk stays small. Unmounting before the load finishes cancels the mount.
 */
export function guideScreen(): Screen {
  let inner: Screen | null = null;
  let gone = false;
  let stopLoading = (): void => undefined;
  return {
    mount(container) {
      gone = false;
      stopLoading = loadingPage(container, '#help');
      void retryLoad(() => import('./guide')).then(
        (m) => {
          if (gone) return;
          stopLoading();
          inner = m.guideContent();
          inner.mount(container);
          if (complained) withdraw(NOT_LOADED);
          complained = false;
          // The router's own focusHeading ran before this chunk loaded; redo it unless the screen moved focus itself.
          const a = document.activeElement;
          if (a === null || a === document.body) focusHeading(container);
        },
        () => {
          if (gone) return;
          stopLoading();
          complained = true;
          notify(NOT_LOADED);
          replaceHash('help');
        },
      );
    },
    unmount() {
      gone = true;
      stopLoading();
      inner?.unmount();
      inner = null;
    },
  };
}
