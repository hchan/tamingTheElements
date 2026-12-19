import { describe, expect, it } from 'vitest';
import { parseTopProcesses, topProcessesLine } from '../../tools/ci/coord-tick-top';

describe('parseTopProcesses', () => {
  it('takes the first n lines as basename plus pcpu', () => {
    const ps = ' %CPU COMM\n 95.2 /usr/bin/node\n 40.0 /Applications/X.app/Contents/MacOS/Chrome Helper\n 10.5 ssh\n  3.0 zsh\n';
    expect(parseTopProcesses(ps)).toEqual(['node 95.2%', 'Chrome Helper 40.0%', 'ssh 10.5%']);
  });
  it('ignores malformed lines', () => {
    expect(parseTopProcesses('garbage\n\n abc node\n 12.0\n 7.5 vite\n')).toEqual(['vite 7.5%']);
  });
  it('returns fewer than n when input is short', () => {
    expect(parseTopProcesses('1.0 a\n')).toEqual(['a 1.0%']);
    expect(parseTopProcesses('')).toEqual([]);
  });
  it('honours n', () => {
    expect(parseTopProcesses('3 a\n2 b\n1 c\n', 2)).toEqual(['a 3%', 'b 2%']);
  });
});

describe('topProcessesLine', () => {
  it('is empty below the threshold', () => {
    expect(topProcessesLine(9.9)).toBe('');
    expect(topProcessesLine(5, 6)).toBe('');
  });
});
