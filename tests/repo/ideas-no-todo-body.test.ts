import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

/** An open idea whose body has a bare `TODO` line is an empty stub a builder cannot act on. ideas/done is history and skipped. */
const dir = resolve(import.meta.dirname, '../../ideas');

it('no open idea has a body line that is exactly TODO', () => {
  const bad: string[] = [];
  for (const sub of readdirSync(dir, { withFileTypes: true })) {
    if (!sub.isDirectory() || sub.name === 'done') continue;
    for (const f of readdirSync(resolve(dir, sub.name), { recursive: true, encoding: 'utf8' })) {
      if (!f.endsWith('.md')) continue;
      const lines = readFileSync(resolve(dir, sub.name, f), 'utf8').split('\n');
      if (lines.some((l) => l.trim() === 'TODO')) bad.push(`${sub.name}/${f}`);
    }
  }
  expect(bad.sort(), `fill in the placeholder TODO body lines of: ${bad.join(', ')}`).toEqual([]);
});
