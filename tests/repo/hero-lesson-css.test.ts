import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
const src = readFileSync(resolve(root, 'src/ui/screens/hero-lesson.ts'), 'utf8');
const css = ['07-hero-grid.css', '08-hero-panel.css']
  .map((f) => readFileSync(resolve(root, 'src/ui/styles/main', f), 'utf8'))
  .join('\n');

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
