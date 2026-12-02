import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The Versus hero panel is hidden with the `hidden` attribute (arcade-versus-panel.dom.test.ts checks the attribute only).
// A `display` declaration on the panel itself beats the UA `[hidden]{display:none}` rule and would keep it visible.
const root = resolve(import.meta.dirname, '../../src/ui/styles');

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? cssFiles(join(dir, e.name)) : e.name.endsWith('.css') ? [join(dir, e.name)] : [],
  );
}

/** Returns "file: selector" for each rule whose selector ends on `.heroPanel` itself (not a descendant) and sets `display`. */
function panelDisplayRules(files: Record<string, string>): string[] {
  const hits: string[] = [];
  for (const [file, raw] of Object.entries(files)) {
    const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const body = m[2] ?? '';
      if (!/(^|[;\s])display\s*:/.test(body)) continue;
      for (const sel of (m[1] ?? '').split(',')) {
        const s = sel.trim();
        // ends on .heroPanel plus optional attribute or pseudo suffixes, and is not itself a :not([hidden]) guard
        if (/\.heroPanel(\[[^\]]*\]|:[\w-]+(\([^)]*\))?)*$/.test(s) && !/:not\(\[hidden\]\)$/.test(s)) hits.push(`${file}: ${s}`);
      }
    }
  }
  return hits;
}

describe('Versus hero panel [hidden]', () => {
  it('no rule sets display on the panel itself', () => {
    const files = Object.fromEntries(cssFiles(root).map((f) => [f, readFileSync(f, 'utf8')]));
    expect(panelDisplayRules(files)).toEqual([]);
  });

  it('the detector flags a display rule on the panel and ignores descendants', () => {
    expect(panelDisplayRules({ a: '.heroPanel { display: flex; }' })).toHaveLength(1);
    expect(panelDisplayRules({ a: '@media (x) { #arcadePick .heroPanel[data-element="fire"] { display:grid } }' })).toHaveLength(1);
    expect(panelDisplayRules({ a: '.heroPanel .heroBlurb { display: none; }' })).toEqual([]);
    expect(panelDisplayRules({ a: '.heroPanel { color: red; }' })).toEqual([]);
  });
});
