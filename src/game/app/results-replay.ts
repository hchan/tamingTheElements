import type { ReplayFile } from '@core/menu-index';
import { el } from '@ui/dom';
import { downloadReplay } from './download';

/** The results screen's replay buttons: watch the match just played in the viewer, or download it. */
export function replayButtons(replay: ReplayFile, watch: () => void): HTMLElement[] {
  const make = (id: string, label: string, run: (button: HTMLButtonElement) => void): HTMLButtonElement => {
    const b = el('button', 'menuButton', label);
    b.type = 'button';
    b.id = id;
    b.addEventListener('click', () => {
      run(b);
    });
    return b;
  };
  return [
    make('watchReplay', 'Watch replay', watch),
    make('downloadReplay', 'Download replay', (button) => {
      downloadReplay(replay).catch(() => {
        button.textContent = 'Download failed';
      });
    }),
  ];
}
