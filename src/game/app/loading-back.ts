/**
 * A way back while a fight's code is still downloading (Versus, World Tour, the intro, any "Loading..." heading): a Back link on
 * the view, and Escape. Leaving the route is what cancels: every screen drops a late download once it is unmounted. Once the
 * game is on the page, `boot/game-guard.ts` takes over.
 */
import { firstWords } from '@ui/dom';
import { menuLink } from '../boot/error-screen';

/** `CINEMATIC_ID` in `flow-screens.ts` (a test keeps the two equal). */
const INTRO_ID = 'cinematic';

/** The view that is waiting for its game, if any. */
function loadingView(doc: Document): HTMLElement | undefined {
  const heading = [...doc.querySelectorAll('#battle > h1')].find((h) => firstWords(h).startsWith('Loading...'));
  const view = heading?.parentElement ?? doc.getElementById(INTRO_ID);
  // An error page replaces the view's content; a game host means the download is done.
  return view && !view.querySelector(':scope > #game, :scope > [role="alert"]') ? view : undefined;
}

/** Watches the page; returns the function that stops. */
export function watchLoadingViews(doc: Document = document): () => void {
  let link: HTMLAnchorElement | undefined;
  let startHash = '';
  const sync = (): void => {
    const view = loadingView(doc);
    if (link && link.parentElement !== view) {
      link.remove();
      link = undefined;
    }
    if (!view || link) return;
    startHash = window.location.hash;
    link = menuLink();
    link.dataset['loadingBack'] = ''; // ui/pad-nav: B takes a pad-only player back from here
    link.style.cssText = 'position:fixed;top:12px;left:12px;z-index:30';
    view.append(link);
  };
  const onKey = (e: KeyboardEvent): void => {
    // On window, so every screen's own Escape runs first; one that already left the screen changed the hash.
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || !link?.isConnected || !loadingView(doc) || window.location.hash !== startHash) return;
    e.preventDefault();
    window.location.hash = '#main';
  };
  const observer = new MutationObserver(sync);
  observer.observe(doc.body, { childList: true, subtree: true });
  window.addEventListener('keydown', onKey);
  sync();
  return () => {
    observer.disconnect();
    window.removeEventListener('keydown', onKey);
    link?.remove();
    link = undefined;
  };
}
