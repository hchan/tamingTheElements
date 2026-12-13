// Pure tests: no relay is contacted; a bad or help argv must return before any env read or connection.
import { afterEach, describe, expect, it } from 'vitest';
import { classifyArgv } from '../../tools/live-match-args';
import { main } from '../../tools/live-match';

const saved = process.argv;
afterEach(() => { process.argv = saved; });

describe('live-match argv', () => {
  it('classifies help, bad and ok', () => {
    expect(classifyArgv(['-h'])).toBe('help');
    expect(classifyArgv(['--help'])).toBe('help');
    expect(classifyArgv(['stray'])).toBe('bad');
    expect(classifyArgv(['-x'])).toBe('bad');
    expect(classifyArgv(['--resume', 'typo'])).toBe('bad');
    expect(classifyArgv([])).toBe('ok');
    expect(classifyArgv(['--inputs', '--trace'])).toBe('ok');
  });
  it('main: -h prints usage and exits 0 with no env; stray positional exits 2 with bad args', async () => {
    const lines: string[] = [];
    process.argv = ['node', 'live-match', '-h'];
    expect(await main({}, (l) => lines.push(l))).toBe(0);
    expect(lines.join('\n')).toContain('--resume');
    lines.length = 0;
    process.argv = ['node', 'live-match', 'stray'];
    expect(await main({ TTE_RELAY_URL: 'https://relay.example.invalid' }, (l) => lines.push(l))).toBe(2);
    expect(lines.join('\n')).toContain('bad args');
  });
});
