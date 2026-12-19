import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// links.test.ts checks that the file exists; this checks that the #fragment exists in it.
import { repoRoot as root } from './helpers/repo-root';
const retired = new Set(['docs/WEBRTC-PLAN.md']);

function mdIn(dir: string): string[] {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? mdIn(`${dir}/${e.name}`) : e.name.endsWith('.md') ? [`${dir}/${e.name}`] : [],
  );
}
// same set links.test.ts scans
const skillMds = readdirSync(resolve(root, '.claude/skills'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(resolve(root, `.claude/skills/${e.name}/SKILL.md`)))
  .map((e) => `.claude/skills/${e.name}/SKILL.md`);
const files = [
  'README.md',
  'CONTRIBUTING.md',
  'CLAUDE.md',
  'SECURITY.md',
  'ideas/README.md',
  ...mdIn('docs'),
  ...mdIn('.claude/rules'),
  ...mdIn('.claude/agents'),
  ...skillMds,
  ...mdIn('tools'),
  ...mdIn('.github'),
].filter((f) => !retired.has(f));

const noFences = (s: string): string => s.replace(/```[\s\S]*?```/g, '');
const linkRe = /\[[^\]]*\]\(([^)\s#]*)#([^)\s]+)(?:\s+"[^"]*")?\)/g;

/** GitHub heading slug: lowercase, drop punctuation except `-` and `_`, spaces to `-`, `-N` for repeats. */
function anchorsOf(raw: string): Set<string> {
  const text = noFences(raw);
  const out = new Set<string>();
  const seen = new Map<string, number>();
  for (const m of text.matchAll(/^#{1,6}[ \t]+(.+?)[ \t#]*$/gm)) {
    const plain = (m[1] ?? '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/[`*]/g, '');
    const slug = plain
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_\- ]/gu, '')
      .replace(/ /g, '-');
    const n = seen.get(slug) ?? 0;
    seen.set(slug, n + 1);
    out.add(n === 0 ? slug : `${slug}-${String(n)}`);
  }
  for (const m of text.matchAll(/<a\s+[^>]*?(?:id|name)="([^"]+)"/g)) out.add(m[1] ?? '');
  return out;
}

function badFragments(file: string, raw: string): string[] {
  const bad: string[] = [];
  for (const m of noFences(raw).matchAll(linkRe)) {
    const path = m[1] ?? '';
    const frag = decodeURIComponent(m[2] ?? '');
    if (/^[a-z][a-z0-9+.-]*:/i.test(path)) continue;
    const target = path ? resolve(root, dirname(file), path) : resolve(root, file);
    if (path && (!target.endsWith('.md') || !existsSync(target))) continue;
    const text = path ? readFileSync(target, 'utf8') : raw;
    if (!anchorsOf(text).has(frag.toLowerCase()) && !anchorsOf(text).has(frag)) {
      bad.push(`${path}#${frag}`);
    }
  }
  return bad;
}

describe('markdown anchors', () => {
  it.each(files)('%s: #fragments match a heading or anchor', (file) => {
    expect(badFragments(file, readFileSync(resolve(root, file), 'utf8'))).toEqual([]);
  });

  it('flags a missing fragment, accepts headings, repeats and <a id>', () => {
    const doc =
      '# Top Level\n## Cadence (x)\n## Cadence (x)\n<a id="old"></a>\n```\n[c](#nope)\n```\n';
    expect([...anchorsOf(doc)].sort()).toEqual(['cadence-x', 'cadence-x-1', 'old', 'top-level']);
    expect(badFragments('docs/X.md', `${doc}[a](#cadence-x-1) [b](#old) [c](#nope)`)).toEqual([
      '#nope',
    ]);
  });
});
