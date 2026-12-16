---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of help-guide and small ui helpers

Method as in mutation-probe-hud-status-guide-1216: one perl mutation per run, only the module's test run (`--project core`), reverted by
`git checkout -- <file>`. 20 mutations over help-guide, assist-label, display-scale and arcade-versus-hints (element-marks read, pinned
by exact equality, not mutated). New cases are in help-guide.test.ts and display-scale.test.ts, each red with the mutation and green without.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| help-guide | `keys.includes(code)` negated; `first !== use` to `===`; `'unbound'` text; TICK_MS doubled; `&&` to `\|\|` in alt | red x5 | |
| help-guide | KEY_WORDS `'-'` word minus to dash | green | KEY_WORDS words pinned |
| help-guide | BAR digit for Tag 2, Attack, Cleanse changed | green x3 | every box wears its own digit beside another key |
| assist-label | `!enabled` flip; step wrap; variant names; replace prefix; modulo `n+1` | red x5 | |
| assist-label | name fallback `String(variant + 1)` to `String(variant)` | green | none: equivalent (no hero has more than 3 variants, so the fallback is unreachable) |
| display-scale | `scale <= 0` to `< 0` | green | 0, -1 and Infinity read 1 |
| display-scale | `Math.min(1` to 2; min ratio `/ 2` | red x2 | |
| arcade-versus-hints | kept check `&&` to `\|\|`; plural `=== 1` to `<= 2` | red x2 | |
