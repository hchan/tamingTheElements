/** What the player reads while the browser has taken the graphics context away (the canvas is frozen or black). */
const TEXT = 'The graphics stopped. Waiting for the picture to come back. If the screen stays black, reload the page.';

/** Shows a message while `canvas` has no graphics context; returns an unsubscribe function that also removes it. */
export function mountContextLossNotice(canvas: EventTarget): () => void {
  let box: HTMLElement | undefined;
  const hide = (): void => {
    box?.remove();
    box = undefined;
  };
  const show = (): void => {
    if (box) return;
    box = document.createElement('div');
    box.id = 'graphicsLost';
    box.setAttribute('role', 'alert');
    box.textContent = TEXT;
    // Inline: it must read over a black canvas on any screen; clicks pass through to the menus and the pause dialog.
    box.style.cssText = 'position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:1000;max-width:80vw;padding:12px 20px;' +
      'background:#111;color:#fff;border:2px solid #fff;border-radius:8px;font:18px/1.4 sans-serif;text-align:center;pointer-events:none;';
    document.body.append(box);
  };
  canvas.addEventListener('webglcontextlost', show);
  canvas.addEventListener('webglcontextrestored', hide);
  return () => {
    canvas.removeEventListener('webglcontextlost', show);
    canvas.removeEventListener('webglcontextrestored', hide);
    hide();
  };
}
