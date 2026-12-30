import type { TourKeyChip } from '@ui/screens/tour';
import { ARCADE_SNAG_SLOT } from '@core/index';
import { leadAbilityNames } from './lead-names';
import { getPadOverrides, padButtonFor, padButtonLabel } from '../platform/input/pad-bindings';

/**
 * The first-fight hints for a gamepad player (the card in the fight and the Tour stage card's Controls row), naming the
 * buttons as bound. The pad has no Snag button of its own: a Snag hero's rope is on its first or second ability button.
 */
const button = (id: string): string => padButtonLabel(padButtonFor(getPadOverrides(), id));

/** The stick always moves; the d-pad is named too unless the player gave its buttons away. */
const dpadMoves = (): boolean => !['up', 'down', 'left', 'right'].some((id) => Object.hasOwn(getPadOverrides(), id));

/** The two ability buttons' words: the hero's ability names, with Snag in place of the one that is its rope. */
function attackWords(snagSlot: number | undefined, names: readonly [string, string] | undefined): readonly [string, string] {
  const [first, second] = names ?? ['Attack', 'Second attack'];
  return [snagSlot === 0 ? 'Snag' : first, snagSlot === 1 ? 'Snag' : second];
}

/** The hint lines of the card (first-run-hint's firstRunLines for a pad). */
export function padFirstRunLines(snagSlot: number | undefined, partner: boolean, names: readonly [string, string] | undefined): readonly string[] {
  const words = attackWords(snagSlot, names);
  const strike = (['primary', 'secondary'] as const).map((id, i) => `${words[i] ?? ''} with ${button(id)}${snagSlot === i ? ' to root the foe' : ''}. `).join('');
  return [
    `Move with the left stick${dpadMoves() ? ' or d-pad' : ''}; your hero faces the enemy on its own. Hold a diagonal to aim by hand.`,
    `${strike}Dash with ${button('swap2')}; hold ${button('swap3')} to Guard.`,
    `Fill one bar of the Super meter, then press ${button('swap4')}. ${partner ? `Tag with ${button('swap1')} to send in a rested hero; p` : 'P'}ress ${button('cleanse')} to Cleanse a root or slow.`,
  ];
}

/** One player's line of a two-player fight's controls hint (input/local-two's controlsHint, for a pad); `team` is the heroes a side. */
export function padControlsHint(who: string, team: number): string {
  const rows: (readonly [string, string])[] = [['primary', 'attack'], ['secondary', 'attack 2'], ['swap2', 'dash'], ['swap3', 'guard'], ['swap4', 'super']];
  if (team >= 2) rows.push(['swap1', 'tag']);
  const words = rows.map(([id, word]) => `${button(id)} ${word}`);
  if (team >= 3) words.push(`${button('swap1')} + right stick tag 2`);
  return `${who}: left stick move, ${words.join(', ')}`;
}

/** The one line for a short window (first-run-hint's firstRunShortLine for a pad). */
export function padFirstRunShortLine(snagSlot: number | undefined, partner: boolean, names: readonly [string, string] | undefined): string {
  const [a, b] = attackWords(snagSlot, names);
  const parts = [`${a} ${button('primary')}`, `${b} ${button('secondary')}`, `Dash ${button('swap2')}`, `Guard ${button('swap3')} (hold)`, `Super ${button('swap4')}`, ...(partner ? [`Tag ${button('swap1')}`] : [])];
  return `Move with the left stick${dpadMoves() ? ' or d-pad' : ''}. ${parts.join(', ')}.`;
}

/** The Tour stage card's two rows of chips for a pad (tour-controls' tourKeysDesktop; the Tour fields three heroes). */
export function tourPadChips(lead: string | undefined): readonly (readonly TourKeyChip[])[] {
  const [a, b] = attackWords(lead === undefined ? undefined : ARCADE_SNAG_SLOT[lead], lead === undefined ? undefined : leadAbilityNames(lead));
  return [
    [
      { keys: ['Stick', ...(dpadMoves() ? ['D-pad'] : [])], action: 'Move' },
      { keys: [button('primary')], action: a },
      { keys: [button('secondary')], action: b },
    ],
    [
      { keys: [button('swap2')], action: 'Dash' },
      { keys: [button('swap3')], action: 'Guard (hold)' },
      { keys: [button('swap4')], action: 'Super' },
      { keys: [button('cleanse')], action: 'Cleanse' },
      { keys: [button('run')], action: 'Run' },
      { keys: [button('swap1')], action: 'Tag', note: '(right stick held: third hero)' },
    ],
  ];
}
