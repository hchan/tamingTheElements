// @vitest-environment happy-dom
// The practice options survive leaving Training (Back, then in again), as the hero pickers keep their choices.
import { afterEach, describe, expect, it } from 'vitest';
import { mountTraining, unmountTraining } from './training';

afterEach(() => {
  unmountTraining();
  document.body.replaceChildren();
});

const ROWS = ['dummyMode', 'infiniteMeter', 'showHitboxes', 'showInputs'];
const row = (id: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(`[data-row="${id}"]`);
  if (!e) throw new Error(`no row ${id}`);
  return e;
};
const shown = (): string[] => ROWS.map((id) => row(id).outerHTML);

describe('Training keeps its options', () => {
  it('Dummy and the three toggles come back as they were left', () => {
    mountTraining(document.body);
    const fresh = shown();
    for (const id of ROWS) row(id).click();
    const left = shown();
    expect(left).not.toEqual(fresh);
    unmountTraining();
    mountTraining(document.body);
    expect(shown()).toEqual(left);
    expect(document.querySelector<HTMLElement>('.trainingMotion')?.hidden).toBe(true);
  });
});
