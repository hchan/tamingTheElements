const HEX_COLOUR = /^#[0-9a-f]{3,8}$/i;

/** Every `.class` and `#id` name (with its leading `.` or `#`) used in a rule prelude of `css`. At-rule params, comments, url(...), strings, attribute selectors and declaration values are ignored. */
export function extractSelectorNames(css: string): Set<string> {
  const clean = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/url\([^)]*\)/gi, '')
    .replace(/(['"])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
  const names = new Set<string>();
  // A prelude is the text since the last `{`, `}` or `;`, up to the next `{`.
  for (const m of clean.matchAll(/(?<=^|[{};])([^{};]*)\{/g)) {
    const prelude = (m[1] ?? '').trim().replace(/\[[^\]]*\]/g, '');
    if (prelude.startsWith('@')) continue;
    for (const s of prelude.matchAll(/[.#]-?[A-Za-z_][\w-]*/g)) {
      if (!HEX_COLOUR.test(s[0])) names.add(s[0]);
    }
  }
  return names;
}

/** Tokens of `source`: maximal runs of letters, digits, `_` and `-` (so `'a b'` and `"a"` both yield a and b). */
export function sourceTokens(source: string): Set<string> {
  return new Set(source.match(/[\w-]+/g) ?? []);
}
