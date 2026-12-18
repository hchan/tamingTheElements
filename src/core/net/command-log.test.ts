import { describe, expect, it } from 'vitest';
import { CommandLog } from './command-log';
import { BATCH_AHEAD_SLACK, ONLINE_CATCH_UP_MAX_DEBT, ROLLBACK_WINDOW } from './limits';

describe('CommandLog', () => {
  it('records each side of the pair by tick and overwrites on re-simulation', () => {
    const l = new CommandLog();
    l.record(0, [1, 2]);
    l.record(1, [3, 4]);
    l.record(0, [9, 8]);
    expect(l.data[0].slice(0, 2)).toEqual([9, 3]);
    expect(l.data[1].slice(0, 2)).toEqual([8, 4]);
  });

  it('stops logging at tick 65536', () => {
    const l = new CommandLog();
    l.record(65535, [5, 6]);
    l.record(65536, [7, 8]);
    expect(l.data[0][65535]).toBe(5);
    expect(l.data[0]).toHaveLength(65536);
    expect(l.data[1]).toHaveLength(65536);
  });
});

describe('net limits contract values', () => {
  it('match the documented numbers', () => {
    expect(ROLLBACK_WINDOW).toBe(8);
    expect(BATCH_AHEAD_SLACK).toBe(64);
    expect(ONLINE_CATCH_UP_MAX_DEBT).toBe(15);
  });
});
