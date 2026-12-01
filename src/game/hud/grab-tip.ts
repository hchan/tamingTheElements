/** The grab-related fields of an ability def (structural, so the helper needs no core import). */
export interface GrabFields {
  readonly grab?: boolean;
  readonly grabThrowPx?: number;
}

/**
 * Tooltip line for a grab (SF-style throw): it beats Guard and Parry and tosses the foe a distance.
 * Empty for an ability that is not a grab. Render only, no sim input (idea: sf-throws).
 */
export function grabTip(def: GrabFields): string {
  if (def.grab !== true) return '';
  const px = def.grabThrowPx ?? 0;
  return Number.isFinite(px) && px > 0 ? `Grab: beats Guard, throws the foe ${String(Math.round(px))} px` : 'Grab: beats Guard';
}

/** The text to show under a slot's description: the description, then the grab line when there is one. */
export function describeWithGrab(description: string, def: GrabFields): string {
  const tip = grabTip(def);
  return tip === '' ? description : `${description}\n${tip}`;
}
