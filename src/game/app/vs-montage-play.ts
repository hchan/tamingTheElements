// Plays a versus or match-end montage plan on a DOM node (idea splash-and-montage-art, S6). Wired by `vs-montage-wire.ts`; no new art.
// Each step sets data attributes and a class on the node at its start time; CSS decides how that looks.
// Reduced motion is already in the plan: it is a single untimed step, which this plays at once.
import { asWritten, el } from '@ui/dom';
import type { MontageStep } from './vs-montage';

/** Schedules `fn` after `ms` and returns a cancel function. Injected so tests need no real clock. */
export type Schedule = (fn: () => void, ms: number) => () => void;
export interface MontageDeps { readonly schedule: Schedule }

/** Real-clock scheduler for the screen that wires it (`vs-montage-wire.ts`). */
export const timeoutSchedule: Schedule = (fn, ms) => {
  const id = setTimeout(fn, ms);
  return () => { clearTimeout(id); };
};

const DATA_ATTRS = ['data-montage-slot', 'data-montage-element', 'data-montage-side', 'data-montage-hero'] as const;

/** Apply one step: replace the previous step's marks, so the node always shows the current step. */
function applyMontageStep(node: HTMLElement, step: MontageStep): void {
  for (const a of DATA_ATTRS) node.removeAttribute(a);
  for (const c of Array.from(node.classList)) if (c.startsWith('montage-step-')) node.classList.remove(c);
  node.classList.add(`montage-step-${step.kind}`);
  node.dataset.montageStep = step.kind;
  if (step.kind === 'backdrop') {
    node.dataset.montageSlot = step.slot;
    node.dataset.montageElement = step.element;
  } else if (step.kind === 'reveal') {
    node.dataset.montageSide = step.side;
    node.dataset.montageHero = step.hero;
    node.dataset.montageElement = step.element;
  }
}

/** Play the steps on their startMs (missing = 0). Returns a cancel function that stops every pending step; idempotent. */
export function playMontage(node: HTMLElement, steps: readonly MontageStep[], deps: MontageDeps): () => void {
  const cancels: Array<() => void> = [];
  let cancelled = false;
  for (const step of steps) {
    cancels.push(deps.schedule(() => { if (!cancelled) applyMontageStep(node, step); }, step.startMs ?? 0));
  }
  return () => {
    if (cancelled) return;
    cancelled = true;
    for (const c of cancels) c();
  };
}

export interface VsFighter {
  readonly name: string;
  readonly element: string;
  readonly art: string;
  /** Who plays this side, written above the name; given when both leads are the same hero. */
  readonly who?: string;
}

function fighterNode(f: VsFighter, side: 'left' | 'right'): HTMLElement {
  const node = el('div', 'montageFighter');
  node.dataset.side = side;
  node.dataset.element = f.element;
  const art = el('img', 'montageArt');
  art.alt = ''; // decoration: the plate below names the hero and element
  art.src = f.art;
  const plate = el('div', 'montagePlate');
  if (f.who !== undefined) plate.append(el('p', 'montageWho', f.who));
  plate.append(asWritten(el('p', 'montageName', f.name)), el('p', 'montageElement', f.element));
  node.append(art, plate);
  return node;
}

/**
 * The two leads under the Versus loading heading (art and name), there from the first frame, reduced motion too: loading can be
 * shorter than the reveal steps. A parentless anchor gets no card. Returns its remover.
 */
export function mountVsCard(anchor: HTMLElement, left: VsFighter, right: VsFighter): () => void {
  const card = el('div', 'montageVs');
  card.append(fighterNode(left, 'left'), el('strong', 'montageVsWord', 'VS'), fighterNode(right, 'right'));
  anchor.after(card);
  return () => { card.remove(); };
}
