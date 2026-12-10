/** Pure hint strings for the Versus pick screen (no DOM). */

/** Stage hint: the base line, plus a note when the stage is the one kept from the last visit. */
export function stageHintText(base: string, kept: string, value: string): string {
  return kept !== '' && value === kept ? `${base} Kept from last time.` : base;
}

/** Fight hint: how many hero slots are still empty ('' when none). */
export function fightHintText(empty: number): string {
  return empty === 0 ? '' : `Pick ${String(empty)} more hero${empty === 1 ? '' : 'es'}`;
}
