import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { suggestRepoint } from '../../tools/ci/idea-move';

import { repoRoot as root } from './helpers/repo-root';
const DIRS = ['brainstorm', 'in-progress', 'done'];

function all(): string[] {
  return DIRS.flatMap((d) => (existsSync(join(root, 'ideas', d)) ? readdirSync(join(root, 'ideas', d)).map((n) => `${d}/${n}`) : []));
}

/** Relative markdown links in ideas/*.md outside code fences that do not resolve. */
function dangling(): string[] {
  const bad: string[] = [];
  for (const d of DIRS) {
    const dir = join(root, 'ideas', d);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
      const file = join(dir, f);
      let fenced = false;
      for (const line of readFileSync(file, 'utf8').split('\n')) {
        if (/^\s*(```|~~~)/.test(line)) {
          fenced = !fenced;
          continue;
        }
        if (fenced) continue;
        const text = line.replace(/`[^`]*`/g, '');
        for (const m of text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
          const href = m[1] ?? '';
          if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('/')) continue;
          const path = href.split('#')[0]?.split('?')[0] ?? '';
          if (path === '') continue;
          if (!existsSync(resolve(dirname(file), path))) {
            const hint = suggestRepoint(all(), `${d}/${f}`, href);
            bad.push(`ideas/${d}/${f} -> ${href}${hint ? ` (repoint to ${hint}, or run pnpm idea:move)` : ''}`);
          }
        }
      }
    }
  }
  return bad;
}

describe('ideas links', () => {
  it('every relative markdown link in ideas/{brainstorm,in-progress,done} resolves', () => {
    expect(dangling()).toEqual([]);
  });
});
