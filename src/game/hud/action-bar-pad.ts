/**
 * The action bar's boxes follow the device each player is using: a pad player reads the pad button that sends the box, as
 * they bound it, a keyboard player the key. A box no single button sends (Tag 2 is the right stick held with Tag) has no
 * pad name rather than a wrong one. Phaser-free and pure apart from the stored bindings.
 */
import { Cmd } from '@core/index';
import { getPadOverrides, padButtonFor, padButtonLabel, type PadOverrides } from '../platform/input/pad-bindings';
import { CLEANSE_LABEL, ELEMENTAL_LABEL, TRAP_LABEL, type KeyLabels } from './action-bar-layout';

/** A box (its id in a KeyLabels) and the pad binding row whose button sends it. */
type Row = readonly [box: number, padRow: string];
const BOTH: readonly Row[] = [[Cmd.primary, 'primary'], [Cmd.secondary, 'secondary'], [Cmd.swap1, 'swap1']];
const ONE_HERO: readonly Row[] = [...BOTH, [Cmd.capture, 'capture'], [Cmd.swap2, 'swap2'], [Cmd.swap3, 'swap3'], [Cmd.swap4, 'swap4']];
/** Bit 6 is the Trap button's here, so there is no Capture row: the Snag box keeps to its own ability button. */
const PARTNER: readonly Row[] = [
  ...BOTH,
  [TRAP_LABEL, 'capture'], [Cmd.dash, 'swap2'], [Cmd.guard, 'swap3'], [Cmd.super, 'swap4'], [Cmd.weather, 'weather'],
  [Cmd.charge, 'charge'], [ELEMENTAL_LABEL, 'elemental'], [CLEANSE_LABEL, 'cleanse'], [Cmd.run, 'run'],
];

/** The long names, shortened to sit in a box's corner. */
const SHORT: Readonly<Record<string, string>> = { 'D-pad Up': 'D↑', 'D-pad Down': 'D↓', 'D-pad Left': 'D←', 'D-pad Right': 'D→' };

export function padKeyLabels(arcade: boolean, o: PadOverrides = getPadOverrides()): KeyLabels {
  return Object.fromEntries((arcade ? PARTNER : ONE_HERO).map(([box, row]) => {
    const name = padButtonLabel(padButtonFor(o, row));
    return [box, SHORT[name] ?? name.replace(/^Button /, '#')];
  }));
}

/** One player's labels: the last device they used decides. */
export interface SeatLabels {
  usedPad(): void;
  usedKey(): void;
  labels(keys: () => KeyLabels): KeyLabels;
}

/** `padAtStart` answers until this player has pressed anything in the fight (did they come in by pad?). */
export function createSeatLabels(arcade: boolean, padAtStart: () => boolean): SeatLabels {
  let last: 'pad' | 'key' | undefined;
  let built: { o: PadOverrides; labels: KeyLabels } | undefined;
  return {
    usedPad: () => { last = 'pad'; },
    usedKey: () => { last = 'key'; },
    labels: (keys) => {
      if (!(last === undefined ? padAtStart() : last === 'pad')) return keys();
      const o = getPadOverrides();
      if (built?.o !== o) built = { o, labels: padKeyLabels(arcade, o) };
      return built.labels;
    },
  };
}
