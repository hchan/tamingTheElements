import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const css = readFileSync(resolve(root, 'src/ui/styles/main/19-tour-stage.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('World Tour stage fact label is readable on desktop', () => {
  const rule = /#tourStage \.tourFactLabel \{([^}]*)\}/.exec(css)?.[1] ?? '';
  it('floors the label at 14 px', () => {
    expect(rule).toMatch(/font-size:\s*max\(14px,\s*0\.62em\)/);
  });
  it('keeps opacity at 0.9 or more', () => {
    const o = /opacity:\s*([\d.]+)/.exec(rule);
    expect(Number(o?.[1])).toBeGreaterThanOrEqual(0.9);
  });
});
