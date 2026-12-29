// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { Cmd } from '@core/index';
import { INPUT_BUTTONS, INPUT_DISPLAY_LABEL, createInputDisplay, describeCommand, pushLiveCmd, recentRuns, rleTicks } from './input-display';
import { DIR_ARROWS } from './training-input-model';

describe('pushLiveCmd and rleTicks', () => {
  it('extends the last run on a repeat and pushes a pair for a new command', () => {
    const rle: number[] = [];
    pushLiveCmd(rle, 8);
    pushLiveCmd(rle, 8);
    expect(rle).toEqual([8, 2]);
    pushLiveCmd(rle, 4);
    expect(rle).toEqual([8, 2, 4, 1]);
  });

  it('drops the oldest pair once over the run cap', () => {
    const rle: number[] = [];
    for (let c = 1; c <= 3; c++) pushLiveCmd(rle, c, 2);
    expect(rle).toEqual([2, 1, 3, 1]);
    pushLiveCmd(rle, 3, 2);
    expect(rle).toEqual([2, 1, 3, 2]);
  });

  it('sums the counts of [cmd, count, ...] pairs', () => {
    expect(rleTicks([5, 2, 0, 3])).toBe(5);
    expect(rleTicks([])).toBe(0);
  });
});

describe('direction glyphs', () => {
  it('come from DIR_ARROWS for all nine axis pairs', () => {
    const bits: Record<string, number> = { '-1': 4, '1': 8 };
    const ybits: Record<string, number> = { '-1': 1, '1': 2 };
    for (const key of Object.keys(DIR_ARROWS)) {
      const [x, y] = key.split(',') as [string, string];
      const cmd = (bits[x] ?? 0) | (ybits[y] ?? 0);
      expect(describeCommand(cmd).text, key).toBe(DIR_ARROWS[key] === '' ? '·' : DIR_ARROWS[key]);
    }
    expect(Object.keys(DIR_ARROWS)).toHaveLength(9);
  });
});

describe('describeCommand', () => {
  it('shows no input as a dot', () => {
    expect(describeCommand(0)).toEqual({ text: '·', spoken: 'no input' });
  });

  it('names directions, diagonals and buttons', () => {
    expect(describeCommand(Cmd.up | Cmd.right | Cmd.primary | Cmd.secondary)).toEqual({
      text: '↗ A+B',
      spoken: 'up-right, attack, special',
    });
    expect(describeCommand(Cmd.left).text).toBe('←');
    expect(describeCommand(Cmd.down | Cmd.left).spoken).toBe('down-left');
    expect(describeCommand(Cmd.capture).spoken).toBe('snag');
  });

  it('cancels opposing directions', () => {
    expect(describeCommand(Cmd.left | Cmd.right).text).toBe('·');
    expect(describeCommand(Cmd.up | Cmd.down | Cmd.primary).text).toBe('A');
  });

  it('keeps the button table in step with Cmd and never uses the retired words', () => {
    const bits = [Cmd.primary, Cmd.secondary, Cmd.capture, Cmd.swap1, Cmd.swap2, Cmd.swap3, Cmd.swap4, Cmd.dash, Cmd.guard, Cmd.super, Cmd.weather, Cmd.charge, Cmd.run];
    expect(INPUT_BUTTONS.map((b) => b.bit)).toEqual(bits);
    expect(new Set(INPUT_BUTTONS.map((b) => b.label)).size).toBe(INPUT_BUTTONS.length);
    expect(INPUT_BUTTONS.map((b) => b.name).join(' ')).not.toMatch(/classic|arcade|ruleset|capture/i);
    expect(Cmd.up | Cmd.down | Cmd.left | Cmd.right).toBe(15);
  });
});

describe('the buttons of a Versus or Tour match', () => {
  it.each([
    [Cmd.capture, 'T', 'trap'],
    [1 << 9, 'X', 'cleanse'],
    [1 << 10, 'E', 'element'],
  ])('bit %s is shown as what it does there', (bit, label, name) => {
    expect(describeCommand(bit, true)).toEqual({ text: label, spoken: name });
  });
});

describe('recentRuns', () => {
  const rle = [0, 3, 4, 2, 4, 1, 16, 5]; // 3 idle, 3 left (two entries merge), 5 attack

  it('returns the newest runs first, cut at the current tick', () => {
    expect(recentRuns(rle, 3, 8)).toEqual([{ cmd: 0, ticks: 3 }]);
    expect(recentRuns(rle, 5, 8)).toEqual([{ cmd: 4, ticks: 2 }, { cmd: 0, ticks: 3 }]);
    expect(recentRuns(rle, 99, 8)).toEqual([{ cmd: 16, ticks: 5 }, { cmd: 4, ticks: 3 }, { cmd: 0, ticks: 3 }]);
  });

  it('limits the rows and handles tick 0 and empty streams', () => {
    expect(recentRuns(rle, 99, 1)).toEqual([{ cmd: 16, ticks: 5 }]);
    expect(recentRuns(rle, 0, 8)).toEqual([]);
    expect(recentRuns([], 10, 8)).toEqual([]);
  });

  it('returns no rows for a zero, negative or non-finite limit', () => {
    expect(recentRuns(rle, 99, 0)).toEqual([]);
    expect(recentRuns(rle, 99, -1)).toEqual([]);
    expect(recentRuns(rle, 99, Number.NaN)).toEqual([]);
  });
});

describe('createInputDisplay', () => {
  const rows = (d: ReturnType<typeof createInputDisplay>, id: string): string[] =>
    [...d.root.querySelectorAll(`#${id} li`)].map((li) => li.textContent);

  it('is a labelled group with a list per player', () => {
    const d = createInputDisplay();
    expect(d.root.getAttribute('role')).toBe('group');
    expect(d.root.getAttribute('aria-label')).toBe(INPUT_DISPLAY_LABEL);
    expect(d.root.querySelectorAll('ol[aria-label]')).toHaveLength(2);
  });

  it('follows the tick for both players and labels each row', () => {
    const d = createInputDisplay();
    d.setInputs([[0, 2, 24, 3], [8, 5]]);
    expect(rows(d, 'inputList1')).toEqual([]);
    d.update(4);
    expect(rows(d, 'inputList1')).toEqual(['→ A×2', '·×2']);
    expect(rows(d, 'inputList2')).toEqual(['→×4']);
    expect(d.root.querySelector('#inputList1 li')?.getAttribute('aria-label')).toBe('right, attack, 2 frames');
    expect(d.root.querySelector('#inputList1 li')?.classList.contains('inputNow')).toBe(true);
  });

  it('says "1 frame" for a one-tick run and "N frames" otherwise', () => {
    const d = createInputDisplay();
    d.setInputs([[0, 2, 24, 3], [8, 5]]);
    d.update(3);
    expect(d.root.querySelector('#inputList1 li.inputNow')?.getAttribute('aria-label')).toMatch(/, 1 frame$/);
    d.update(5);
    expect(d.root.querySelector('#inputList2 li.inputNow')?.getAttribute('aria-label')).toMatch(/, 5 frames$/);
  });

  it('changes its key as the tick advances, so stepping redraws the lists', () => {
    const d = createInputDisplay();
    d.setInputs([[0, 2, 24, 40], [8, 50]]);
    d.update(1);
    const key = (): string | undefined => d.root.querySelector<HTMLElement>('#inputList1')?.dataset['key'];
    const before = key();
    expect(before).toEqual(expect.any(String));
    d.update(1);
    expect(key()).toBe(before);
    d.update(31);
    expect(key()).not.toBe(before);
  });

  it('shows the display by default and never uses the retired words', () => {
    const d = createInputDisplay();
    d.setInputs([[0, 2, 0x7fff0, 3], [8, 5]]);
    d.update(5);
    expect(d.root.hidden).toBe(false);
    const lis = [...d.root.querySelectorAll<HTMLElement>('#inputList1 li')];
    expect(lis.map((li) => li.dataset['cmd'])).toEqual([String(0x7fff0), '0']);
    expect(lis[0]?.getAttribute('aria-label')).toContain('3 frames');
    expect(d.root.innerHTML).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('can be hidden, catches up when shown and clears without streams', () => {
    const d = createInputDisplay();
    d.setInputs([[0, 2], [8, 5]]);
    d.setVisible(false);
    expect(d.root.hidden).toBe(true);
    d.update(2);
    expect(rows(d, 'inputList2')).toEqual([]);
    d.setVisible(true);
    expect(rows(d, 'inputList2')).toEqual(['→×2']);
    d.setInputs(undefined);
    expect(rows(d, 'inputList2')).toEqual([]);
  });
});
