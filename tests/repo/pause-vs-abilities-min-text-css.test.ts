import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
const read = (f: string): string => readFileSync(resolve(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('pause button and Versus ability line keep at least 14 px text', () => {
  it('.pauseButton is 14 px or more', () => {
    const m = /\n\.pauseButton \{([^}]*)\}/.exec(read('src/ui/styles/main/02-menu-controls.css'));
    expect(m?.[1]).toMatch(/font-size:\s*14px;/);
  });
  it('#arcadePick .vsAbilities is floored at 14 px', () => {
    const m = /\n#arcadePick \.vsAbilities \{([^}]*)\}/.exec(read('src/ui/styles/main/06-versus-picker.css'));
    expect(m?.[1]).toMatch(/font-size:\s*max\(14px,\s*0\.75em\);/);
  });
});
