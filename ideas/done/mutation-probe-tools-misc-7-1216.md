---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probe: tools/ci helpers, batch 7 (mutation-probe-tools-misc-7-1216)

18 hand mutations in local-date, flag-arg, mq-wp-id-pure, e2e-port and jsonl-read, each run against all their sibling tests. 14 went red; 4 survived and got cases in `tests/repo/tools-misc-7-mutation-probes.test.ts` (all four red under the mutation, green clean). `\d{1,5}` -> `\d{1,6}` in parseE2ePort also survived but is equivalent (the 1024..65535 range check rejects it anyway). No source file changed; every mutation reverted by `git checkout -- <file>`.

| Module | Mutation | Sibling tests | Test added |
|---|---|---|---|
| flag-arg rejectUnknownFlags | `a.length === eq + 1` -> `=== eq` (empty `--x=`) | green (survived) | yes |
| flag-arg rejectUnknownFlags | drop `v === ''` check | green (survived) | yes |
| flag-arg rejectUnknownFlags | drop bare `--` skip | green (survived) | yes |
| e2e-port parseE2ePort | `n >= 1024` -> `1023` | green (survived) | yes |
| local-date | drop `getMonth() + 1` | red | no |
| flag-arg flagValue | drop `--flag` next-token check | red | no |
| flag-arg intFlagValue | `\d+` -> `\d*` | red | no |
| mq-wp-id deriveWpId | `=== 1` -> `>= 1`; `\|\|` -> `&&` | red (2) | no |
| e2e-port | upper bound `<=` -> `<`; pages `+ 1` dropped; reuse `=== '1'` flipped; `--list` swapped | red (4) | no |
| jsonl-read | `torn <= 0`; plural flip; `!== null`; dedupe key | red (4) | no |
