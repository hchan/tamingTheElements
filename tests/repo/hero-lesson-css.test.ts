import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'src/ui/screens/hero-lesson.ts'), 'utf8');
const css = readFileSync(resolve(root, 'src/ui/styles/main/07-hero-grid.css'), 'utf8');

describe('hero lesson styling', () => {
  const classes = [...new Set([...src.matchAll(/el\('[a-z0-9]+', '(hero[A-Za-z]+)'/g)].map((m) => m[1] as string))];
  it('finds the hero lesson classes', () => {
    expect(classes).toContain('heroPractise');
    expect(classes).toContain('heroLesson');
  });
  it.each(classes)('%s has a CSS rule', (c) => {
    expect(css).toContain(`.${c}`);
  });
});
