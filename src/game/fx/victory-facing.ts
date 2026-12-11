/**
 * Winners whose approved victory still is painted looking LEFT (tools/assets/victory-gen/provenance/approval.json `facing`). The winner
 * card sits on the left, beside the loser, so a left-looking still faces away from its foe: it is mirrored. Front/right stills are drawn as painted.
 */
export const VICTORY_LOOKS_LEFT: ReadonlySet<string> = new Set(['brazgor', 'zephra', 'nykra', 'umbrel']);
