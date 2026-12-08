// Regenerates tests/fixtures/legacy/ability-sounds.json:
//   git show legacy-crafty-1.0:war/WEB-INF/private/src/abilities.js > ~/claudetmp/abilities.js
//   node tools/gen/gen-ability-sounds.mjs ~/claudetmp/abilities.js tests/fixtures/legacy/ability-sounds.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const [inPath, outPath] = process.argv.slice(2);
if (!inPath || !outPath) {
  console.error('usage: node tools/gen/gen-ability-sounds.mjs <abilities.js> <out.json>');
  process.exit(2);
}
if (!existsSync(inPath)) {
  console.error(`gen-ability-sounds: input not found: ${inPath}`);
  process.exit(1);
}
const lines = readFileSync(inPath, 'utf8').split('\n');
const out = {}; let cur = null;
for (const l of lines) {
  const m = /^\s*spriteName\s*:\s*['"](\w+)['"]/.exec(l);
  if (m) { cur = m[1]; if (!(cur in out)) out[cur] = null; continue; }
  const s = /Global\.playSound\('(\w+)'\)/.exec(l);
  if (s && cur && out[cur] === null && !l.trim().startsWith('//')) out[cur] = s[1];
}
if (Object.keys(out).length === 0) {
  console.error('gen-ability-sounds: no spriteName entries found in input; output left untouched');
  process.exit(1);
}
writeFileSync(outPath, JSON.stringify({ _source: 'git show legacy-crafty-1.0:war/WEB-INF/private/src/abilities.js; first Global.playSound after each spriteName (null = silent)', sounds: out }, null, 2) + '\n');
