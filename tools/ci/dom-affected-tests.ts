/**
 * Builder check: dom tests affected by a changed src/ui or src/game module (dom-affected-builder-check-1216). A builder who edited
 * src/ui/screens/guide-data.ts and ran only its own test left guide.dom.test.ts red on the PC gate (2026-12-16): the dom test
 * imports the module but was not edited. Pure selector over an injected `sources` map (repo path -> file text): follows relative
 * imports transitively from each *.dom.test.ts and returns the dom tests that reach any changed src/ui or src/game file.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

export const DOM_TEST = /\.dom\.test\.ts$/;
const UI_SCOPE = /^src\/(ui|game)\/.+\.(ts|tsx)$/;
const REL_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)'(\.{1,2}\/[^']*)'/g;

function resolveImport(from: string, spec: string, sources: ReadonlyMap<string, string>): string | undefined {
  const base = normalize(join(dirname(from), spec)).replace(/\\/g, '/');
  return [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, base].find((c) => sources.has(c));
}

export function domAffectedTests(changed: readonly string[], sources: ReadonlyMap<string, string>): string[] {
  const targets = new Set(changed.filter((p) => UI_SCOPE.test(p)));
  if (targets.size === 0) return [];
  const out: string[] = [];
  for (const test of [...sources.keys()].filter((p) => DOM_TEST.test(p)).sort()) {
    const seen = new Set<string>([test]);
    const queue = [test];
    let hit = false;
    while (queue.length > 0 && !hit) {
      const cur = queue.pop() as string;
      for (const m of (sources.get(cur) ?? '').matchAll(REL_IMPORT)) {
        const dep = resolveImport(cur, m[1] as string, sources);
        if (!dep || seen.has(dep)) continue;
        if (targets.has(dep)) { hit = true; break; }
        seen.add(dep);
        queue.push(dep);
      }
    }
    if (hit || targets.has(test)) out.push(test);
  }
  return out;
}

/** Reads every .ts/.tsx under src/ui and src/game (the only places a dom test lives). */
export function loadUiSources(root: string = process.cwd()): Map<string, string> {
  const map = new Map<string, string>();
  const walk = (rel: string): void => {
    for (const e of readdirSync(join(root, rel), { withFileTypes: true })) {
      const p = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name)) map.set(p, readFileSync(join(root, p), 'utf8'));
    }
  };
  for (const d of ['src/ui', 'src/game']) walk(d);
  return map;
}
