import { replaceHash } from '../dom';
import { focusHeading } from '../keyboard';
import { loadingPage } from './loading-page';
import { notify } from '../../game/platform/storage/notices';
import { retryLoad } from '../../game/platform/retry-load';
import type { Screen } from './screen';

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
          // The router's own focusHeading ran before this chunk loaded; redo it unless the screen moved focus itself.
          const a = document.activeElement;
          if (a === null || a === document.body) focusHeading(container);
        },
        () => {
          if (gone) return;
          stopLoading();
          notify('Guide could not load. Reload the page.');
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
