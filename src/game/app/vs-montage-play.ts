// Plays a versus or match-end montage plan on a DOM node (idea splash-and-montage-art, S6). Not imported by any screen yet; no art.
// Each step sets data attributes and a class on the node at its start time; CSS (a later slice) decides how that looks.
// Reduced motion is already in the plan: it is a single untimed step, which this plays at once.
import type { MontageStep } from './vs-montage';

/** Schedules `fn` after `ms` and returns a cancel function. Injected so tests need no real clock. */
export type Schedule = (fn: () => void, ms: number) => () => void;
export interface MontageDeps { readonly schedule: Schedule }

/** Real-clock scheduler for the screen that wires this later. */
export const timeoutSchedule: Schedule = (fn, ms) => {
  const id = setTimeout(fn, ms);
  return () => { clearTimeout(id); };
};

const DATA_ATTRS = ['data-montage-slot', 'data-montage-element', 'data-montage-side', 'data-montage-hero'] as const;

/** Apply one step: replace the previous step's marks, so the node always shows the current step. */
export function applyMontageStep(node: HTMLElement, step: MontageStep): void {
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
