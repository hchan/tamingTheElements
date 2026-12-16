---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of ui state helpers (version, roster-cursor, keyboard, router)

One perl mutation per run, only the module's test run (`--project core`), reverted by `git checkout -- <file>`. 20 mutations; the 7
green ones got cases in the new src/ui/ui-state-mutation-probes.test.ts (each red with its mutation, green without).

| module | mutation | before | test added |
| --- | --- | --- | --- |
| version | version `=== 'string'` flipped; `\|\|` to `&&` in showMenuVersionStamp; `'unknown'` to `'dev'` | red x3 | |
| version | `env.DEV === true` to `env.DEV` | green | DEV `'1'` and `1` do not show the stamp |
| roster-cursor | `Math.min(n - 1` to `Math.min(n` | red | |
| roster-cursor | `next >= n` to `next > n`; `next < 0` to `next <= 0` | green x2 | vertical step onto row 0 and off a partial last row |
| roster-cursor | `dx !== 0` to `dx > 0` | green | diagonal and double left moves clamp |
| keyboard | Escape drops `defaultPrevented`; `hasHref` dropped; SELECT removed; `loading` owner; text-input check dropped | red x5 | |
| keyboard | `'Spacebar'` key name removed | green | Spacebar clicks a link |
| router | RACE_ID min `{0,64}`; `replay?` prefix; `race` in PLAIN_ROUTES; `tour: 'play'` alias | red x4 | |
| router | RACE_ID max 64 to 65 | green | 64 accepted, 65 goes to main |
| router | `tutorial?` to `tutorial` prefix | green | `#tutorialx` goes to main |
