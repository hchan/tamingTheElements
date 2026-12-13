/**
 * `tsx tools/ci/idea-relink.ts [--check]`: after an idea file moves between ideas/brainstorm, in-progress and done,
 * rewrite dangling links to it. Covers markdown links `](path.md)` in ideas/ (relative to the file) and the
 * `"idea": "ideas/<folder>/<slug>.md"` paths in tools/ci/known-red.json (repo-root relative). A link is only touched
 * when its target is missing and exactly one idea of that name exists. `--check` rewrites nothing and exits 1 on dangling.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { execFileSync } from 'node:child_process';

const FOLDERS = ['brainstorm', 'in-progress', 'done'];

export interface RelinkResult { fixed: string[]; dangling: string[] }

function findIdea(root: string, name: string): string[] {
  return FOLDERS.map((f) => `ideas/${f}/${name}`).filter((p) => existsSync(join(root, p)));
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

/** Fix links in every idea markdown and in known-red.json; returns what changed and what stays dangling. */
export function relinkIdeas(root: string, write = true): RelinkResult {
  const res: RelinkResult = { fixed: [], dangling: [] };
  for (const file of walk(join(root, 'ideas'))) {
    const rel = relative(root, file).split('\\').join('/');
    const text = readFileSync(file, 'utf8');
    const next = text.replace(/\]\(([^)#\s]+\.md)((?:#[^)\s]*)?)\)/g, (m, href: string, frag: string) => {
      if (/^[a-z]+:/i.test(href) || href.startsWith('/')) return m;
      const target = posix.normalize(posix.join(dirname(rel), href));
      if (!target.startsWith('ideas/') || existsSync(join(root, target))) return m;
      const hits = findIdea(root, posix.basename(target));
      if (hits.length !== 1) { res.dangling.push(`${rel}: ${href}`); return m; }
      let nh = posix.relative(dirname(rel), hits[0]!);
      if (!nh.startsWith('.')) nh = `./${nh}`;
      res.fixed.push(`${rel}: ${href} -> ${nh}`);
      return `](${nh}${frag})`;
    });
    if (write && next !== text) writeFileSync(file, next);
  }
  const kr = join(root, 'tools/ci/known-red.json');
  if (existsSync(kr)) {
    const text = readFileSync(kr, 'utf8');
    const next = text.replace(/("idea":\s*")([^"]+)(")/g, (m, a: string, p: string, c: string) => {
      if (existsSync(join(root, p))) return m;
      const hits = findIdea(root, posix.basename(p));
      if (hits.length !== 1) { res.dangling.push(`known-red.json: ${p}`); return m; }
      res.fixed.push(`known-red.json: ${p} -> ${hits[0]}`);
      return `${a}${hits[0]}${c}`;
    });
    if (write && next !== text) writeFileSync(kr, next);
  }
  return res;
}

if (process.argv[1]?.endsWith('idea-relink.ts')) {
  const args = process.argv.slice(2);
  const usage = 'usage: idea-relink.ts [--check]';
  if (args.includes('--help')) { console.log(usage); process.exit(0); }
  const bad = args.find((a) => a !== '--check');
  if (bad !== undefined) { console.error(`unknown argument: ${bad}\n${usage}`); process.exit(2); }
  const check = args.includes('--check');
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const r = relinkIdeas(root, !check);
  for (const f of r.fixed) console.log(`${check ? 'would fix' : 'fixed'} ${f}`);
  for (const d of r.dangling) console.log(`dangling ${d}`);
  process.exit(check && (r.fixed.length || r.dangling.length) ? 1 : 0);
}
