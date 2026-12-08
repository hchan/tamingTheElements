import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
const css = readFileSync(resolve(root, 'src/ui/styles/help.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('help panel text stays at least 14 px on desktop', () => {
  it('floors the done chip at 14 px and keeps the old em ratio above it', () => {
    const m = /\.helpDoneChip\s*\{([^}]*)\}/.exec(css);
    expect(m, '.helpDoneChip rule').not.toBeNull();
    expect(m?.[1]).toMatch(/font-size:\s*max\(14px,\s*0\.75em\)/);
  });
  it('has no bare font-size under 0.9em outside a max(14px, ...) floor on the move list', () => {
    const m = /\.helpMoveList\s*\{([^}]*)\}/.exec(css);
    expect(m?.[1] ?? '').not.toMatch(/font-size:\s*0\.\d+em/);
  });
});
