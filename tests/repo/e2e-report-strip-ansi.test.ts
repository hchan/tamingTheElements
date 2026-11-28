import { describe, expect, it } from 'vitest';
import { stripAnsi } from '../../tools/ci/e2e-report';

const ESC = String.fromCharCode(27);

describe('stripAnsi', () => {
  it('removes colour codes and keeps the text', () => {
    expect(stripAnsi(`${ESC}[31mred${ESC}[0m text`)).toBe('red text');
  });
  it('removes multi-parameter sequences', () => {
    expect(stripAnsi(`${ESC}[1;32;40mok${ESC}[39m`)).toBe('ok');
  });
  it('removes cursor-style sequences with letter finals', () => {
    expect(stripAnsi(`a${ESC}[2Kb${ESC}[1Ac`)).toBe('abc');
  });
  it('leaves plain text and the empty string unchanged', () => {
    expect(stripAnsi('plain [31m text')).toBe('plain [31m text');
    expect(stripAnsi('')).toBe('');
  });
});
