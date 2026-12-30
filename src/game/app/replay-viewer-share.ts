import type { ReplayFile } from '@core/menu-index';
import { el } from '@ui/dom';
import { encodeShareLink, encodeShareText } from './replay-share';

export type StatusLine = { textContent: string | null };
export const NO_REPLAY = 'Open a replay first.';

export function menuButton(label: string): HTMLButtonElement {
  return el('button', 'menuButton', label);
}

export interface ShareParts {
  readonly share: HTMLElement;
  readonly paste: HTMLTextAreaElement;
  readonly loadBtn: HTMLButtonElement;
  readonly copyBtn: HTMLButtonElement;
  readonly linkBtn: HTMLButtonElement;
}

export function buildShare(): ShareParts {
  const share = el('div', 'replayShare');
  const paste = el('textarea');
  paste.id = 'replayPaste';
  paste.rows = 2;
  paste.setAttribute('aria-label', 'Replay text');
  paste.placeholder = 'Paste replay text here';
  const loadBtn = menuButton('Load pasted text');
  loadBtn.id = 'replayLoadText';
  loadBtn.type = 'button';
  const copyBtn = menuButton('Copy replay text');
  copyBtn.id = 'replayCopyText';
  copyBtn.type = 'button';
  const linkBtn = menuButton('Copy replay link');
  linkBtn.id = 'replayCopyLink';
  linkBtn.type = 'button';
  share.append(paste, loadBtn, copyBtn, linkBtn);
  return { share, paste, loadBtn, copyBtn, linkBtn };
}

/** The two copy buttons: the current replay as text or as a link. */
export function wireCopyText(
  parts: ShareParts,
  status: StatusLine,
  current: { replay: ReplayFile | undefined },
): void {
  const { paste, copyBtn, linkBtn } = parts;
  const copy = (link: boolean): void => {
    const replay = current.replay;
    if (!replay) {
      status.textContent = NO_REPLAY;
      return;
    }
    void import('@core/lazy-index')
      .then(async ({ serializeReplay }) => {
        const json = serializeReplay(replay);
        const url = link ? encodeShareLink(location.href, json) : undefined;
        const text = url ?? encodeShareText(json);
        const noun = url ? 'link' : 'text';
        try {
          await navigator.clipboard.writeText(text);
          status.textContent = link && !url ? 'Replay too long for a link; replay text copied.' : `Replay ${noun} copied.`;
        } catch {
          // No clipboard permission: leave the text selected so it can be copied by hand.
          paste.value = text;
          paste.select();
          status.textContent = `${link && !url ? 'Replay too long for a link. ' : ''}Copy the selected replay ${noun}.`;
        }
      })
      .catch((e: unknown) => {
        console.warn('replay copy failed', e);
        status.textContent = 'Could not copy the replay. Try again.';
      });
  };
  copyBtn.addEventListener('click', () => { copy(false); });
  linkBtn.addEventListener('click', () => { copy(true); });
}
