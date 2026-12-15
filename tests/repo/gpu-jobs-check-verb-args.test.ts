import { describe, expect, it } from 'vitest';
import { UsageError } from '../../tools/gpu-queue/client';
import { checkVerbArgs, parseArgs } from '../../tools/gpu-queue/jobs';

const check = (verb: string, ...argv: string[]): void => { checkVerbArgs(verb, parseArgs(argv)); };

describe('checkVerbArgs', () => {
  it('rejects an extra positional with UsageError', () => {
    expect(() => { check('status', 'extra'); }).toThrow(UsageError);
    expect(() => { check('status', 'extra'); }).toThrow(/unexpected argument "extra" for gpu:status/);
    expect(() => { check('cancel', 'idA', 'idB'); }).toThrow(/unexpected argument "idB"/);
    expect(() => { check('fetch', 'a', 'b', 'c'); }).toThrow(/unexpected argument "c"/);
  });

  it('rejects a flag the verb ignores', () => {
    expect(() => { check('status', '--all'); }).toThrow(UsageError);
    expect(() => { check('status', '--all'); }).toThrow(/flag --all does not apply to gpu:status/);
    expect(() => { check('list', '--yes'); }).toThrow(/does not apply/);
    expect(() => { check('cancel', 'id', '--now'); }).toThrow(/does not apply/);
    expect(() => { check('wait', 'id', '--follow'); }).toThrow(/does not apply/);
  });

  it('always allows --json', () => {
    for (const v of ['submit', 'status', 'ram-summary', 'list', 'cancel', 'remove', 'log', 'fetch', 'wait', 'setup', 'admin']) {
      expect(() => { check(v, '--json'); }).not.toThrow();
    }
  });

  it('returns silently for an unknown verb', () => {
    expect(() => { check('bogus', 'a', 'b', '--all', '--json'); }).not.toThrow();
  });

  it('accepts each verb its own flags and positionals', () => {
    expect(() => { check('cancel', 'id', '--force'); }).not.toThrow();
    expect(() => { check('remove', 'id', '--yes'); }).not.toThrow();
    expect(() => { check('list', '--all', '--newest', '3'); }).not.toThrow();
    expect(() => { check('ram-summary', '--last', '5'); }).not.toThrow();
    expect(() => { check('submit', 'q.json', '--with', 'p', '--now', '--wait'); }).not.toThrow();
    expect(() => { check('log', 'id', '--follow'); }).not.toThrow();
    expect(() => { check('fetch', 'id', 'dest'); }).not.toThrow();
    expect(() => { check('setup', '--rotate'); }).not.toThrow();
    expect(() => { check('admin', 'pause', 'id', '--before', 'x'); }).not.toThrow();
  });
});
