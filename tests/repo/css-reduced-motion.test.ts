import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every CSS `animation` / `transition` (and `animation-name`) declaration must respect reduced motion:
 *  - it sits inside `@media (prefers-reduced-motion: no-preference)`, or
 *  - its file has a `@media (prefers-reduced-motion: reduce)` block that sets animation/transition to none, or
 *  - the file is allowlisted below with a reason.
 * The in-game Settings switch is covered globally by `html[data-reduce-motion='true'] *` in main/01-base.css (pinned below).
 */
const root = resolve(import.meta.dirname, '../..');

const ALLOWLIST: Record<string, string> = {
  // path -> reason; none today.
};

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? cssFiles(join(dir, e.name)) : e.name.endsWith('.css') ? [join(dir, e.name)] : [],
  );
}

interface Decl {
  readonly prop: string;
  readonly value: string;
  readonly media: readonly string[];
}

/** Flat declaration list with the enclosing @media preludes; comments stripped. */
function declarations(css: string): Decl[] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: Decl[] = [];
  const stack: string[] = [];
  let buf = '';
  const flush = (): void => {
    const m = /^\s*([a-z-]+)\s*:\s*([\s\S]*?)\s*$/.exec(buf);
    if (m) out.push({ prop: m[1] ?? '', value: m[2] ?? '', media: stack.filter((s) => s.startsWith('@media')) });
    buf = '';
  };
  for (const ch of src) {
    if (ch === '{') {
      stack.push(buf.trim());
      buf = '';
    } else if (ch === '}') {
      flush();
      stack.pop();
    } else if (ch === ';') flush();
    else buf += ch;
  }
  return out;
}

const MOTION = new Set(['animation', 'transition', 'animation-name']);
const isNone = (d: Decl): boolean => /^(?:none|0s)\b/.test(d.value);
const isMotion = (d: Decl): boolean => MOTION.has(d.prop) && !isNone(d);
const reduceNone = (d: Decl): boolean =>
  d.media.some((m) => /prefers-reduced-motion:\s*reduce/.test(m)) && MOTION.has(d.prop) && isNone(d);
const guarded = (d: Decl): boolean => d.media.some((m) => /prefers-reduced-motion:\s*no-preference/.test(m));

const files = [...cssFiles(resolve(root, 'src')), ...cssFiles(resolve(root, 'public/assets/css'))];

describe('CSS reduced motion', () => {
  it('parses declarations', () => {
    const d = declarations('@media (a) { .x { animation: y 1s; } }');
    expect(d).toEqual([{ prop: 'animation', value: 'y 1s', media: ['@media (a)'] }]);
  });

  it('the Settings switch disables all animation and transition globally', () => {
    const text = readFileSync(resolve(root, 'src/ui/styles/main/01-base.css'), 'utf8');
    const base = declarations(text);
    expect(base.some((d) => d.prop === 'animation' && d.value.startsWith('none'))).toBe(true);
    expect(base.some((d) => d.prop === 'transition' && d.value.startsWith('none'))).toBe(true);
    expect(text).toContain("html[data-reduce-motion='true'] *");
  });

  it('finds motion rules to check', () => {
    const n = files.flatMap((f) => declarations(readFileSync(f, 'utf8'))).filter(isMotion).length;
    expect(n).toBeGreaterThan(20);
  });

  it.each(files.map((f) => f.slice(root.length + 1)))('%s: motion respects prefers-reduced-motion', (rel) => {
    const decls = declarations(readFileSync(resolve(root, rel), 'utf8'));
    const motion = decls.filter((d) => isMotion(d) && !guarded(d));
    if (motion.length === 0 || ALLOWLIST[rel] !== undefined) return;
    expect(
      decls.some(reduceNone),
      `${rel} has unguarded ${motion.map((d) => d.prop).join(', ')}: wrap in @media (prefers-reduced-motion: no-preference) or add a @media (prefers-reduced-motion: reduce) override that sets it to none`,
    ).toBe(true);
  });
});
