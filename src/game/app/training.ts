import { el } from '@ui/dom';
import { getBindings } from '../platform/input/bindings';
import { heldInput } from './training-input-model';
import { DEFAULT_TRAINING_PANEL } from './training-panel-model';
import { trainingPanel } from './training-panel-view';
import '../../ui/styles/training-panel.css';

/**
 * The `#training` route (Help > Training), its own chunk: the practice options panel plus a read-only display of the keys
 * you are holding, so you can check what the game reads from your keyboard. No match runs here, nothing is saved.
 */
export interface TrainingPage {
  readonly root: HTMLElement;
  /** Detaches the key listeners. */
  dispose(): void;
}

export function createTrainingPage(doc: Document = document): TrainingPage {
  const root = el('div', 'menuPage trainingPage');
  const title = el('h1', 'heading', 'Training');
  const back = el('a', 'menuLink', 'Back');
  back.setAttribute('href', '#help');
  const panel = trainingPanel({ initial: DEFAULT_TRAINING_PANEL, onChange: () => undefined, onReset: () => undefined });

  const display = el('div', 'trainingInput');
  display.id = 'trainingInput';
  display.setAttribute('role', 'group');
  display.setAttribute('aria-label', 'Input display');
  const keys = el('output', 'trainingInputKeys', '·');
  keys.id = 'trainingInputKeys';
  keys.dataset['empty'] = 'true';
  display.append(el('div', 'trainingInputTitle', 'Keys held'), keys);

  root.append(title, el('p', 'trainingHint', 'Hold keys to see what the game reads.'), panel.root, display, back);

  const held = new Set<string>();
  const show = (): void => {
    const h = heldInput(held, getBindings());
    keys.textContent = h.text;
    keys.setAttribute('aria-label', h.spoken);
    keys.dataset['empty'] = String(held.size === 0);
  };
  const down = (e: KeyboardEvent): void => {
    held.add(e.code);
    show();
  };
  const up = (e: KeyboardEvent): void => {
    held.delete(e.code);
    show();
  };
  const clear = (): void => {
    held.clear();
    show();
  };
  doc.addEventListener('keydown', down);
  doc.addEventListener('keyup', up);
  window.addEventListener('blur', clear);
  return {
    root,
    dispose: () => {
      doc.removeEventListener('keydown', down);
      doc.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    },
  };
}

let page: TrainingPage | undefined;

export function unmountTraining(): void {
  page?.dispose();
  page?.root.remove();
  page = undefined;
}

export function mountTraining(container: HTMLElement): void {
  unmountTraining();
  page = createTrainingPage();
  container.append(page.root);
}
