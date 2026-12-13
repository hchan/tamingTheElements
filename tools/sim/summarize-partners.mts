// Prints the tables for `snag-trap-teams.mts partners` output: tsx tools/sim/summarize-partners.mts <partners.json> [topPairs]
import { parseIntArg } from './cli-int.mts';
import { readFileSync } from 'node:fs';
import { pairResidual, wilson } from './pair-stats';
const usage = 'usage: tsx tools/sim/summarize-partners.mts <partners.json> [topPairs]';
if (process.argv[2] === '--help' || process.argv[2] === '-h') { console.log(usage); process.exit(0); }
let raw = '';
try { raw = readFileSync(process.argv[2] ?? '', 'utf8'); } catch { console.error(`${usage}\ncannot read ${process.argv[2] ?? '(no file given)'}`); process.exit(2); }
const d = JSON.parse(raw), top = parseIntArg(process.argv[3], 'top', { min: 1, fallback: 5 });
const pct = (w: number, n: number): number => Math.round((1000 * w) / n) / 10;
const rows = Object.entries<any>(d.rows).map(([r, v]) => ({ r, any: pct(v.anyW, v.any), nAny: v.any, lead: pct(v.leadW, v.lead), nLead: v.lead })).sort((a, b) => b.any - a.any);
console.log(`${d.size}v${d.size}: matches ${d.tot.n}, KO ${d.tot.ko}, stalemate ${d.tot.stalemate}, timeout ${d.tot.timeout}, draws ${d.tot.draws}, tags/match ${(d.tot.tags / d.tot.n).toFixed(1)}, timeOvers/match ${(d.tot.timeOvers / d.tot.n).toFixed(2)}, p50 ${d.tot.secsP50}s p90 ${d.tot.secsP90}s`);
console.log('race | on-roster win % (n) | lead win % (n)');
for (const x of rows) console.log(`${x.r} | ${x.any} (${x.nAny}) | ${x.lead} (${x.nLead})`);
console.log(`spread on-roster ${rows[rows.length - 1]!.any}..${rows[0]!.any} = ${(rows[0]!.any - rows[rows.length - 1]!.any).toFixed(1)} pp; lead ${Math.min(...rows.map((x) => x.lead))}..${Math.max(...rows.map((x) => x.lead))}`);
const eff: Record<string, number> = Object.fromEntries(Object.entries<any>(d.rows).map(([r, v]) => [r, v.anyW / v.any]));
const ci = (w: number, n: number): string => { const x = wilson(w, n); return `${(100 * x.lo).toFixed(1)}..${(100 * x.hi).toFixed(1)}`; };
const pr = Object.entries<any>(d.pairs).map(([k, v]) => {
  const [a, b] = k.split('+') as [string, string], r = pairResidual(v.w, v.g, eff[a]!, eff[b]!);
  return { k, p: pct(v.w, v.g), n: v.g, ci: ci(v.w, v.g), exp: Math.round(1000 * r.expected) / 10, res: Math.round(1000 * r.residual) / 10, sig: r.significant };
});
const fmt = (x: (typeof pr)[number]): string => `${x.k} ${x.p}% [${x.ci}] (${x.n}) exp ${x.exp}% res ${x.res >= 0 ? '+' : ''}${x.res} pp${x.sig ? ' *' : ''}`;
const byWin = [...pr].sort((a, b) => b.p - a.p);
console.log('best pairs: ' + byWin.slice(0, top).map(fmt).join('; '));
console.log('worst pairs: ' + byWin.slice(-top).map(fmt).join('; '));
const byRes = [...pr].sort((a, b) => b.res - a.res);
console.log('synergy (residual after both race effects, 95% Wilson, * = expectation outside the interval): ' + byRes.slice(0, top).map(fmt).join('; '));
console.log('anti-synergy: ' + byRes.slice(-top).reverse().map(fmt).join('; '));
console.log(`pairs with expectation outside the 95% interval: ${pr.filter((x) => x.sig).length} of ${pr.length} (about ${(pr.length * 0.05).toFixed(0)} by chance)`);
