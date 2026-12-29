// Test helper: does to the page what the browser's "Translate this page" does to the DOM.

/** As a plain string: the DOM types call the element deprecated, and it is what the translator puts in. */
const FONT: string = 'font';
const KEPT = '[translate="no"], .notranslate, script, style, textarea, font';

/**
 * Swaps each text node under `root` for `<font><font>new words</font></font>`, the way Chrome and Edge do: the old node leaves the
 * page and the words read back changed. `translate="no"` parts are left alone, and so is text translated before.
 */
export function translatePage(root: Element = document.body): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) texts.push(n as Text);
  for (const t of texts) {
    if (t.data.trim() === '' || t.parentElement === null || t.parentElement.closest(KEPT) !== null) continue;
    const outer = document.createElement(FONT);
    const inner = document.createElement(FONT);
    inner.textContent = `~${t.data}`;
    outer.append(inner);
    t.replaceWith(outer);
  }
}

/** True while `node` still shows translated words (nothing wrote over them since). */
export const isTranslated = (node: Element | null): boolean => node !== null && node.querySelector(FONT) !== null;
