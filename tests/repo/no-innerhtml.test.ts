import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';

/** Raw-HTML sinks: assignment to innerHTML/outerHTML, insertAdjacentHTML(...) and document.write(...). */
const SINK = /\.(?:innerHTML|outerHTML)\s*(?:\+|-)?=(?!=)|\binsertAdjacentHTML\s*\(|\bdocument\s*\.\s*write(?:ln)?\s*\(/;

/** Returns true when a source line (comment lines ignored) uses a raw-HTML sink. */
export function usesRawHtml(line: string): boolean {
  const t = line.trim();
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return false;
  return SINK.test(line);
}

describe('src builds DOM with el()/textContent only', () => {
  it('flags offending sample lines and ignores comments and reads', () => {
    expect(usesRawHtml('node.innerHTML = html;')).toBe(true);
    expect(usesRawHtml("x.outerHTML += '<b>';")).toBe(true);
    expect(usesRawHtml("host.insertAdjacentHTML('beforeend', s);")).toBe(true);
    expect(usesRawHtml('document.write(s);')).toBe(true);
    expect(usesRawHtml('// never innerHTML = x')).toBe(false);
    expect(usesRawHtml('expect(n.outerHTML).toBe(s);')).toBe(false);
  });

  it('no tracked non-test src file uses innerHTML/outerHTML/insertAdjacentHTML/document.write', () => {
    const files = execFileSync('git', ['ls-files', 'src'], { cwd: ROOT, encoding: 'utf8', timeout: 30_000 })
      .split('\n')
      .filter((f) => /\.ts$/.test(f) && !/\.test\.ts$/.test(f));
    expect(files.length).toBeGreaterThan(50);
    const hits: string[] = [];
    for (const f of files) {
      readFileSync(join(ROOT, f), 'utf8')
        .split('\n')
        .forEach((l, i) => {
          if (usesRawHtml(l)) hits.push(`${f}:${String(i + 1)}: ${l.trim()}`);
        });
    }
    expect(hits).toEqual([]);
  });
});
