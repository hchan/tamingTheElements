import { getPadOverrides, padButtonFor, padButtonLabel, type PadOverrides } from '../platform/input/pad-bindings';
import type { TutorialStep, TutorialTarget } from './tutorial-steps';

/**
 * The gamepad line of a Practice or drill card. The lessons name keys; a pad player needs the button of the lesson's slot and
 * the way to Skip: every pad button is a fight button, so that way goes through the pause button and the pause dialog.
 */
const ROW: Partial<Record<TutorialTarget['kind'], string>> = { trap: 'capture', super: 'swap4', weather: 'weather', cleanse: 'cleanse', guard: 'swap3' };

export const leaveLabel = (place: string): string => `Back to ${place}`;

/** The line under the lesson (`step` undefined: the done card). `leave` is the words on the leave button. */
export function padHint(step: TutorialStep | undefined, leave: string, o: PadOverrides = getPadOverrides()): string {
  const name = (row: string): string => padButtonLabel(padButtonFor(o, row));
  const way = `press ${name('pause')}, then choose ${leave}.`;
  const t = step?.target;
  const row = t ? (t.kind === 'ability' ? t.which : ROW[t.kind]) : undefined;
  if (row === undefined) return `Gamepad: ${way}`;
  return `Gamepad: this slot is ${name(row)}. To leave, ${way}`;
}
