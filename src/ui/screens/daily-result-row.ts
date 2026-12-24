import { el, menuButton, statusEl } from '../dom';

/** Long enough for the new card to be in the page: a live region is read only when its text changes there. */
const SAY_AFTER_MS = 100;

/**
 * A result row: the share line, a "Copy result" button and a polite live status
 * ("Copied" or "Copy failed"). An optional `note` (not copied) shows beside the line. The line and note are also said once to
 * screen readers. Takes strings only; the caller supplies `copy`.
 */
export function dailyResultRow(line: string, copy: (text: string) => Promise<void>, note?: string): HTMLElement {
  const row = el('div', 'dailyResultRow');
  row.id = 'dailyResultRow';
  const status = statusEl('span', 'dailyResultStatus');
  const button = menuButton('Copy result', () => {
    copy(line).then(
      () => {
        status.textContent = 'Copied';
      },
      () => {
        status.textContent = 'Copy failed';
      },
    );
  });
  const said = statusEl('span', 'srOnly');
  setTimeout(() => { said.textContent = note === undefined ? line : `${line}. ${note}`; }, SAY_AFTER_MS);
  row.append(el('p', 'dailyResultLine', line), ...(note === undefined ? [] : [el('p', 'dailyResultNote', note)]), button, status, said);
  return row;
}
