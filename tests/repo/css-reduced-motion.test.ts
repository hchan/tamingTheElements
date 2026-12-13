import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every CSS `animation` / `transition` (and `animation-name`) declaration must respect reduced motion:
 *  - it sits inside `@media (prefers-reduced-motion: no-preference)`, or
 *  - its selector is repeated in a `@media (prefers-reduced-motion: reduce)` block (same file) that sets animation/transition to none, or
 *  - the `file :: selector` pair is allowlisted below with a reason.
 * The in-game Settings switch is covered globally by `html[data-reduce-motion='true'] *` in main/01-base.css (pinned below).
 */
import { repoRoot as root } from './helpers/repo-root';

const ALLOWLIST: Record<string, string> = {
  // 'path :: selector' -> reason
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
  /** Normalised selector list of the innermost style rule (empty for at-rule-level declarations). */
  readonly selectors: readonly string[];
}

/** Flat declaration list with the enclosing @media preludes; comments stripped. */
function declarations(css: string): Decl[] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: Decl[] = [];
  const stack: string[] = [];
  let buf = '';
  const flush = (): void => {
    const m = /^\s*([a-z-]+)\s*:\s*([\s\S]*?)\s*$/.exec(buf);
    if (m) {
      const rule = stack.length > 0 ? (stack[stack.length - 1] ?? '') : '';
      const selectors = rule.startsWith('@') ? [] : rule.split(',').map((x) => x.replace(/\s+/g, ' ').trim());
      out.push({ prop: m[1] ?? '', value: m[2] ?? '', media: stack.filter((s) => s.startsWith('@media')), selectors });
    }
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

const BASE_MOTION = ['animation', 'transition', 'animation-name', 'transition-duration', 'animation-duration'];
const MOTION = new Set(BASE_MOTION.flatMap((p) => [p, `-webkit-${p}`]));
const DURATION = /^(?:-webkit-)?(?:transition|animation)-duration$/;
/** Durations are "none" when every number is zero; other props when they start with none or 0s. */
const isNone = (d: Decl): boolean => (DURATION.test(d.prop) ? !/[1-9]/.test(d.value) : /^(?:none|0s)\b/.test(d.value));
const isMotion = (d: Decl): boolean => MOTION.has(d.prop) && !isNone(d);
const reduceNone = (d: Decl): boolean =>
  d.media.some((m) => /prefers-reduced-motion:\s*reduce/.test(m)) && MOTION.has(d.prop) && isNone(d);
const guarded = (d: Decl): boolean => d.media.some((m) => /prefers-reduced-motion:\s*no-preference/.test(m));

const files = [...cssFiles(resolve(root, 'src')), ...cssFiles(resolve(root, 'public/assets/css'))];

describe('CSS reduced motion', () => {
  it('parses declarations', () => {
    const d = declarations('@media (a) { .x { animation: y 1s; } }');
    expect(d).toEqual([{ prop: 'animation', value: 'y 1s', media: ['@media (a)'], selectors: ['.x'] }]);
  });

  it('flags duration longhands and -webkit- forms outside no-preference blocks', () => {
    const flagged = (css: string): boolean => declarations(css).some((d) => isMotion(d) && !guarded(d));
    expect(flagged('.x { transition-duration: 200ms; }')).toBe(true);
    expect(flagged('.x { -webkit-animation-duration: 1s; }')).toBe(true);
    expect(flagged('.x { -webkit-transition: opacity 1s; }')).toBe(true);
    expect(flagged('.x { transition-duration: 0s; }')).toBe(false);
    expect(flagged('@media (prefers-reduced-motion: no-preference) { .x { transition-duration: 200ms; } }')).toBe(false);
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

  it.each(files.map((f) => f.slice(root.length + 1)))('%s: every animated selector has a reduce override', (rel) => {
    const decls = declarations(readFileSync(resolve(root, rel), 'utf8'));
    const overridden = new Set(decls.filter(reduceNone).flatMap((d) => d.selectors));
    const gaps = new Set<string>();
    for (const d of decls) {
      if (!isMotion(d) || guarded(d)) continue;
      for (const sel of d.selectors) if (!overridden.has(sel) && ALLOWLIST[`${rel} :: ${sel}`] === undefined) gaps.add(sel);
    }
    expect(
      [...gaps],
      `${rel}: these selectors have an unguarded animation/transition: wrap it in @media (prefers-reduced-motion: no-preference), add the same selector to a @media (prefers-reduced-motion: reduce) block that sets it to none, or allowlist "${rel} :: <selector>" with a reason`,
    ).toEqual([]);
  });

  it('allowlist entries are still needed', () => {
    const stale = Object.keys(ALLOWLIST).filter((key) => {
      const [rel, sel] = key.split(' :: ');
      const decls = declarations(readFileSync(resolve(root, rel ?? ''), 'utf8'));
      return !decls.some((d) => isMotion(d) && !guarded(d) && d.selectors.includes(sel ?? ''));
    });
    expect(stale).toEqual([]);
  });
});
