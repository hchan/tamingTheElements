import { el } from '@ui/dom';
import { plural } from '../platform/text';
import { DIR_ARROWS } from './training-input-model';

/**
 * Input display for the replay viewer: the recent commands of both fighters as direction plus button chips. Pure
 * presentation over the recorded command streams (the bit layout is `Cmd` in src/core/sim/commands.ts, pinned by a test);
 * it never touches the sim.
 */

/** A run-length coded command stream, `[value, count, ...]` (the replay file's `inputs` entries). */
type Rle = readonly number[];

const UP = 1;
const DOWN = 2;
const LEFT = 4;
const RIGHT = 8;

/** Button bits in display order, with a short label and a spoken name. Bit 6 is the Snag (or trap) button. */
export const INPUT_BUTTONS: readonly { readonly bit: number; readonly label: string; readonly name: string }[] = [
  { bit: 1 << 4, label: 'A', name: 'attack' },
  { bit: 1 << 5, label: 'B', name: 'special' },
  { bit: 1 << 6, label: 'S', name: 'snag' },
  { bit: 1 << 7, label: '1', name: 'swap 1' },
  { bit: 1 << 8, label: '2', name: 'swap 2' },
  { bit: 1 << 9, label: '3', name: 'swap 3' },
  { bit: 1 << 10, label: '4', name: 'swap 4' },
  { bit: 1 << 11, label: 'D', name: 'dash' },
  { bit: 1 << 12, label: 'G', name: 'guard' },
  { bit: 1 << 13, label: 'U', name: 'super' },
  { bit: 1 << 14, label: 'W', name: 'weather' },
  { bit: 1 << 15, label: 'C', name: 'charge' },
  { bit: 1 << 16, label: 'R', name: 'run' },
];

/** What three of the bits do in a Versus or Tour match (and in Training); the sim's flags give them a second meaning there. */
const VERSUS_BUTTONS: Readonly<Record<number, { readonly label: string; readonly name: string }>> = {
  [1 << 6]: { label: 'T', name: 'trap' },
  [1 << 9]: { label: 'X', name: 'cleanse' },
  [1 << 10]: { label: 'E', name: 'element' },
};

/** Spoken direction name by "x,y" axis pair; the glyphs live in `DIR_ARROWS` (training-input-model.ts). */
const DIR_NAMES: Readonly<Record<string, string>> = {
  '0,0': 'neutral',
  '0,-1': 'up',
  '0,1': 'down',
  '-1,0': 'left',
  '1,0': 'right',
  '-1,-1': 'up-left',
  '1,-1': 'up-right',
  '-1,1': 'down-left',
  '1,1': 'down-right',
};

export interface CommandText {
  /** Visible text, for example "↗ A+B"; "·" for no input. */
  readonly text: string;
  /** Screen-reader text, for example "up-right, attack, special"; "no input" for none. */
  readonly spoken: string;
}

/** Opposing directions cancel, as in the sim's axis helpers. `versus` names the buttons as a Versus or Tour match uses them. */
export function describeCommand(cmd: number, versus = false): CommandText {
  const x = ((cmd & RIGHT) !== 0 ? 1 : 0) - ((cmd & LEFT) !== 0 ? 1 : 0);
  const y = ((cmd & DOWN) !== 0 ? 1 : 0) - ((cmd & UP) !== 0 ? 1 : 0);
  const key = `${String(x)},${String(y)}`;
  const arrow = DIR_ARROWS[key] as string;
  const dir = DIR_NAMES[key] as string;
  const pressed = INPUT_BUTTONS.filter((b) => (cmd & b.bit) !== 0).map((b) => (versus ? VERSUS_BUTTONS[b.bit] ?? b : b));
  const text = [arrow, pressed.map((b) => b.label).join('+')].filter((s) => s !== '').join(' ');
  const spoken = [...(dir === 'neutral' ? [] : [dir]), ...pressed.map((b) => b.name)].join(', ');
  return { text: text === '' ? '·' : text, spoken: spoken === '' ? 'no input' : spoken };
}

export interface InputRun {
  readonly cmd: number;
  /** Ticks the command was held. */
  readonly ticks: number;
}

/**
 * The most recent `limit` runs of identical commands among ticks `0 .. tick-1` (the ticks already simulated), newest
 * first. Adjacent RLE entries with the same value merge into one run.
 */
export function recentRuns(rle: Rle, tick: number, limit: number): InputRun[] {
  if (!Number.isFinite(limit) || limit <= 0) return [];
  const spans: { cmd: number; ticks: number }[] = [];
  let end = 0;
  for (let i = 0; i + 1 < rle.length && end < tick; i += 2) {
    const n = Math.min(rle[i + 1] as number, tick - end);
    end += n;
    const cmd = rle[i] as number;
    const last = spans[spans.length - 1];
    if (last?.cmd === cmd) last.ticks += n;
    else spans.push({ cmd, ticks: n });
  }
  return spans.slice(-limit).reverse();
}

export interface InputDisplay {
  readonly root: HTMLElement;
  /** Shows the history up to `tick` (ticks already simulated). Cheap when nothing changed. */
  update(tick: number): void;
  /** Swaps in the replay's streams (or clears them); `versus` picks the button names. */
  setInputs(inputs: readonly [Rle, Rle] | undefined, versus?: boolean): void;
  /**
   * Live use (training): appends one 50 Hz tick of commands for both sides and shows the newest runs. Player 2 (the dummy)
   * has no column until it has pressed something.
   */
  sample(cmds: readonly [number, number]): void;
  setVisible(visible: boolean): void;
}

/** Accessible name of the input display group (also the training panel's toggle label). */
export const INPUT_DISPLAY_LABEL = 'Input display';
/** DOM id of the input display root (the training panel's toggle points `aria-controls` at it). */
export const INPUT_DISPLAY_ID = 'inputDisplay';

const ROWS = 6;
/** Run entries kept per side in live use; older ones are dropped. */
const LIVE_RUNS = 32;

/** Appends one tick of `cmd` to a live RLE stream: extends the last run or starts a new one, dropping the oldest run past `maxRuns`. */
export function pushLiveCmd(rle: number[], cmd: number, maxRuns = LIVE_RUNS): void {
  if (rle.length >= 2 && rle[rle.length - 2] === cmd) rle[rle.length - 1] = (rle[rle.length - 1] as number) + 1;
  else {
    rle.push(cmd, 1);
    if (rle.length > maxRuns * 2) rle.splice(0, 2);
  }
}

/** Total ticks covered by an RLE stream (the sum of its counts). */
export function rleTicks(rle: readonly number[]): number {
  return rle.reduce((n, v, i) => (i % 2 === 1 ? n + v : n), 0);
}

export function createInputDisplay(): InputDisplay {
  const root = el('div');
  root.id = INPUT_DISPLAY_ID;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', INPUT_DISPLAY_LABEL);
  let inputs: readonly [Rle, Rle] | undefined;
  let versusNames = false;
  let tickNow = 0;

  const lists = [0, 1].map((side) => {
    const col = el('div', 'inputCol');
    const list = el('ol', 'inputList');
    list.id = `inputList${String(side + 1)}`;
    list.setAttribute('aria-label', `Player ${String(side + 1)} recent inputs, newest first`);
    col.append(el('div', 'inputTitle', `Player ${String(side + 1)}`), list);
    root.append(col);
    return list;
  });

  let liveRle: [number[], number[]] | undefined;

  const render = (): void => {
    if (root.hidden) return;
    lists.forEach((list, side) => {
      const rle = inputs?.[side as 0 | 1];
      const runs = rle ? recentRuns(rle, tickNow, ROWS) : [];
      const key = runs.map((r) => `${String(r.cmd)}x${String(r.ticks)}`).join(',');
      if (list.dataset['key'] === key) return;
      list.dataset['key'] = key;
      list.replaceChildren(
        ...runs.map((r, i) => {
          const d = describeCommand(r.cmd, versusNames);
          const li = el('li', i === 0 ? 'inputRun inputNow' : 'inputRun');
          li.dataset['cmd'] = String(r.cmd);
          li.setAttribute('aria-label', `${d.spoken}, ${plural(r.ticks, 'frame')}`);
          li.append(el('span', 'inputKeys', d.text), el('span', 'inputTicks', `×${String(r.ticks)}`));
          return li;
        }),
      );
    });
  };

  const update = (tick: number): void => {
    tickNow = tick;
    render();
  };

  return {
    root,
    update,
    setInputs: (next, versus = false) => {
      inputs = next;
      versusNames = versus;
      (lists[1]?.parentElement as HTMLElement).hidden = false;
      tickNow = 0;
      for (const l of lists) delete l.dataset['key'];
      render();
    },
    sample: (cmds) => {
      versusNames = true; // live use is Training, which plays by the Versus rules
      if (!liveRle || inputs !== liveRle) liveRle = [[], []];
      inputs = liveRle;
      const live: number[][] = liveRle;
      live.forEach((rle, side) => {
        pushLiveCmd(rle, cmds[side as 0 | 1]);
      });
      // Runs are [cmd, count, ...]: hide the dummy's column while every retained command is empty.
      (lists[1]?.parentElement as HTMLElement).hidden = !(live[1] as number[]).some((v, i) => i % 2 === 0 && v !== 0);
      update(Math.max(rleTicks(live[0] as number[]), rleTicks(live[1] as number[])));
    },
    setVisible: (visible) => {
      root.hidden = !visible;
      render();
    },
  };
}
