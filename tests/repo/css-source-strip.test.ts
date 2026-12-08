import { describe, expect, it } from 'vitest';
import { stripCssComments } from './css-source';

describe('stripCssComments', () => {
  it('removes a multi-line comment', () => {
    expect(stripCssComments('a{}\n/* one\n two */\nb{}')).toBe('a{}\n\nb{}');
  });

  it('removes two comments on one line without eating the text between', () => {
    expect(stripCssComments('/* x */a{color:red}/* y */')).toBe('a{color:red}');
  });
});
