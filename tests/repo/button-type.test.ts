import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// A <button> without a type is a submit button inside a form. Every button created anywhere in src outside src/core
// (non-test files) must set `.type = ...` or `setAttribute('type', ...)` on the same variable within the next WINDOW lines.
// A creation that is returned directly (`return el('button', ...)`) is a factory: its callers set the type, so it is skipped.
import { repoRoot as root } from './helpers/repo-root';
const WINDOW = 6;
const CREATE = /(?:\bel\('button'|createElement\((?:'button'|"button")\))/;

/** Non-test .ts/.tsx files under src, minus the DOM-free src/core. */
function scannedFiles(listed: string): string[] {
  return listed
    .split('\n')
    .filter((f) => f.startsWith('src/') && !f.startsWith('src/core/'))
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
}

const files = scannedFiles(execFileSync('git', ['ls-files', 'src'], { cwd: root, encoding: 'utf8', timeout: 30_000 }));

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

  it('scans every src folder except core, including a new one (self-test)', () => {
    const list = scannedFiles(
      'src/core/a.ts\nsrc/newfolder/x.ts\nsrc/newfolder/x.test.ts\nsrc/ui/y.tsx\nsrc/ui/z.css',
    );
    expect(list).toEqual(['src/newfolder/x.ts', 'src/ui/y.tsx']);
    expect(files).toContain('src/game/a11y/pause-dialog.ts');
    expect(files).toContain('src/game/boot/presentation.ts');
    expect(files.some((f) => f.startsWith('src/core/'))).toBe(false);
  });

  it('every created button sets its type', () => {
    expect(files.length, 'scan listed no files').toBeGreaterThan(0);
    const bad = files.flatMap((f) =>
      untypedButtons(readFileSync(resolve(root, f), 'utf8')).map((m) => `${f} ${m}`),
    );
    expect(bad).toEqual([]);
  });
});
