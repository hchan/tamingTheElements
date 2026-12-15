import { el, menuButton, statusEl } from '../dom';

/**
 * A result row: the share line, a "Copy result" button and a polite live status
 * ("Copied" or "Copy failed"). An optional `note` (not copied) shows beside the line. Takes strings only; the caller supplies `copy`.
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
  row.append(el('p', 'dailyResultLine', line), ...(note === undefined ? [] : [el('p', 'dailyResultNote', note)]), button, status);
  return row;
}
