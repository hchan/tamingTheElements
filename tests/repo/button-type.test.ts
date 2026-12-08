import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// A <button> without a type is a submit button inside a form. Every button created in src/ui, src/game/hud and src/game/app
// (non-test files) must set `.type = ...` or `setAttribute('type', ...)` on the same variable within the next WINDOW lines.
// A creation that is returned directly (`return el('button', ...)`) is a factory: its callers set the type, so it is skipped.
import { repoRoot as root } from './helpers/repo-root';
const WINDOW = 6;
const CREATE = /(?:\bel\('button'|createElement\((?:'button'|"button")\))/;

const files = execFileSync('git', ['ls-files', 'src/ui', 'src/game/hud', 'src/game/app'], {
  cwd: root,
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));

/** Returns "line N" problems: a button creation whose variable gets no type assignment in the next WINDOW lines. */
function untypedButtons(src: string): string[] {
  const lines = src.split('\n');
  const bad: string[] = [];
  lines.forEach((text, i) => {
    if (!CREATE.test(text) || /^\s*return\b/.test(text)) return;
    const name = /(?:\b(?:const|let|var)\s+)?(\w+)(?::\s*[\w<>[\]| ]+)?\s*=\s*[^=]*$/.exec(
      text.slice(0, text.search(CREATE) + 1),
    )?.[1];
    const rest = lines.slice(i, i + 1 + WINDOW).join('\n');
    const typed =
      name !== undefined &&
      new RegExp(`\\b${name}\\.type\\s*=|\\b${name}\\.setAttribute\\(\\s*['"]type['"]`).test(rest);
    if (!typed) bad.push(`line ${String(i + 1)}: ${text.trim()}`);
  });
  return bad;
}

describe('button type guard', () => {
  it('flags a button without a type and accepts one with a type (self-test)', () => {
    expect(
      untypedButtons(`const b = el('button', 'x', 'Go');\nb.type = 'button';\nb.id = 'a';`),
    ).toEqual([]);
    expect(untypedButtons(`const b = el('button', 'x', 'Go');\nb.id = 'a';`)).toHaveLength(1);
  });

  it('every created button sets its type', () => {
    const bad = files.flatMap((f) =>
      untypedButtons(readFileSync(resolve(root, f), 'utf8')).map((m) => `${f} ${m}`),
    );
    expect(bad).toEqual([]);
  });
});
