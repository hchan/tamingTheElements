import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Moved from the a11y e2e "document has a language and a title": the page shell declares its language and has a non-empty title.

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

describe('index.html accessibility basics', () => {
  it('declares the page language on <html>', () => {
    expect(html).toMatch(/<html[^>]*\slang="en"/);
  });

  it('has a non-empty <title>', () => {
    const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
    expect(title.trim()).not.toBe('');
  });
});
