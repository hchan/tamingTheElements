import { describe, expect, it } from 'vitest';
import { headedFlag, parseCommand, positiveMs } from '../../tools/ci/browser-slot-args';
import { pickPort, portHolders } from '../../tools/ci/browser-slot-port';
import * as slot from '../../tools/ci/browser-slot';

describe('browser-slot-args', () => {
  it('parseCommand takes the part after the first -- and drops later bare --', () => {
    expect(parseCommand(['a', '--', 'pnpm', 'e2e', '--', '--list'])).toEqual(['pnpm', 'e2e', '--list']);
    expect(parseCommand(['x', 'y'])).toEqual(['x', 'y']);
  });
  it('headedFlag refuses headed/ui/debug unless allowed', () => {
    expect(headedFlag(['pw', '--headed'], {})).toBe('--headed');
    expect(headedFlag(['pw', '--ui-port=1'], {})).toBe('--ui-port=1');
    expect(headedFlag(['pw', '--debug'], { TTE_ALLOW_HEADED: '1' })).toBeUndefined();
    expect(headedFlag(['pw', '--grep', 'x'], {})).toBeUndefined();
  });
  it('positiveMs falls back on NaN, empty, zero and negative', () => {
    expect(positiveMs('250', 9)).toBe(250);
    for (const bad of [undefined, '', '  ', 'abc', '0', '-5']) expect(positiveMs(bad, 9)).toBe(9);
  });
  it('positiveMs accepts digits only, up to the setTimeout limit', () => {
    for (const bad of ['1e3', '0x10', ' 5', '-1', '2147483648', 'Infinity', '1.5', '99999999999999999999']) expect(positiveMs(bad, 9)).toBe(9);
    expect(positiveMs('2147483647', 9)).toBe(2147483647);
    expect(positiveMs('250', 9)).toBe(250);
  });
});

describe('browser-slot-port', () => {
  it('portHolders formats lsof output and notes unknown holders', () => {
    expect(portHolders(1, () => 'p12\ncnode\np34\ncvite\n')).toBe('pid 12 (node), pid 34 (vite)');
    expect(portHolders(1, () => '')).toContain('holder unknown');
  });
  it('pickPort returns the first free port or undefined', async () => {
    expect(await pickPort(100, 5, (p) => Promise.resolve(p === 102))).toBe(102);
    expect(await pickPort(100, 3, () => Promise.resolve(false))).toBeUndefined();
  });
  it('browser-slot still re-exports the moved names', () => {
    for (const n of ['parseCommand', 'headedFlag', 'positiveMs', 'portFree', 'portHolders', 'pickPort'] as const) {
      expect(typeof slot[n]).toBe('function');
    }
  });
});

describe('browserSlotCount', () => {
  it('accepts only plain digits 1..8, else 2', () => {
    for (const bad of [undefined, '', 'x', '0', '1.5', '0x2', '1e9', 'Infinity', '-3', '9', '1000000000']) {
      expect(slot.browserSlotCount(bad === undefined ? {} : { TTE_BROWSER_SLOTS: bad })).toBe(2);
    }
    expect(slot.browserSlotCount({ TTE_BROWSER_SLOTS: '3' })).toBe(3);
    expect(slot.browserSlotCount({ TTE_BROWSER_SLOTS: '8' })).toBe(8);
  });
});
