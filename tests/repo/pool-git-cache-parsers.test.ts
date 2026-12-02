import { describe, expect, it } from 'vitest';
import { parseGrepLog, parseSinceLog } from '../../tools/ci/pool-git-cache';

describe('parseGrepLog', () => {
  it('accepts a limited grep', () => {
    expect(parseGrepLog(['log', '--oneline', '-5', '--grep=x', 'main'])).toEqual({ limit: 5, text: 'x' });
  });
  it('accepts a grep without a limit', () => {
    expect(parseGrepLog(['log', '--oneline', '--grep=my-slug', 'main'])).toEqual({ limit: undefined, text: 'my-slug' });
  });
  it('rejects a last arg that is not main', () => {
    expect(parseGrepLog(['log', '--oneline', '-5', '--grep=x', 'dev'])).toBeUndefined();
  });
  it('rejects an unknown flag', () => {
    expect(parseGrepLog(['log', '--oneline', '--all', '--grep=x', 'main'])).toBeUndefined();
  });
  it('rejects a second --grep=', () => {
    expect(parseGrepLog(['log', '--oneline', '--grep=x', '--grep=y', 'main'])).toBeUndefined();
  });
});

describe('parseSinceLog', () => {
  const ok = ['log', '-1', '--format=%H', '--since=2 days ago', 'main', '--', 'src/core'];
  it('accepts the 7-arg shape', () => {
    expect(parseSinceLog(ok)).toEqual({ since: '2 days ago', path: 'src/core' });
  });
  it('rejects a wrong arg count', () => {
    expect(parseSinceLog(ok.slice(0, 6))).toBeUndefined();
    expect(parseSinceLog([...ok, 'extra'])).toBeUndefined();
  });
  it('rejects pathspec magic in the path', () => {
    expect(parseSinceLog([...ok.slice(0, 6), 'src/*.ts'])).toBeUndefined();
    expect(parseSinceLog([...ok.slice(0, 6), ':(top)src'])).toBeUndefined();
  });
  it('rejects a since without the prefix', () => {
    expect(parseSinceLog(['log', '-1', '--format=%H', '2 days ago', 'main', '--', 'src/core'])).toBeUndefined();
  });
});
