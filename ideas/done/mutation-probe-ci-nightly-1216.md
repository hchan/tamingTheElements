---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Hand-mutation probe of nightly and push helpers in tools/ci

One mutation per row applied by hand, then only the module's own tests run (push-slot-pick, push-slot-23-fallback, nightly-gate-green-pick, nightly-push-*, nightly-stage, nightly-rest-*), then reverted by `git checkout`. Green rows got a case in tests/repo/ci-pure-mutation-probes-3.test.ts, which goes red under the mutation and is green without it.

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| push-slot-pick | age limit `>` to `>=` | green | exact 48 h is picked, +1 ms blocks |
| push-slot-pick | `pre.sha === g` to `!==` | red | |
| push-slot-pick | drop already-on-origin check | red | |
| push-slot-pick | precheck `&&` to `\|\|` | red | |
| push-slot-pick | drop unknown-age check | red | |
| push-slot-pick | drop descendant-of-origin check | red | |
| nightly-gate-green-pick | drop `g === tested` | green | tested sha refused with reflexive ancestry |
| nightly-gate-green-pick | sha regex `{40}` to `{39,40}` | green | 39-char sha refused |
| nightly-gate-green-pick | drop already-in-origin check | red | |
| nightly-gate-green-pick | drop descends-origin check | red | |
| nightly-red-unrelated | empty reds returns true | red | |
| nightly-red-unrelated | drop tsconfig from GLOBAL | green | tsconfig change makes reds related |
| nightly-red-unrelated | drop `/index.ts` extension | green | directory import resolves to index.ts |
| nightly-red-unrelated | drop non-relative import skip | green | none (equivalent: a package name never matches a changed path) |
| nightly-stage | untestedLocal `> 0` to `>= 0` | red | |
| nightly-stage | pushResult not-run verdict inverted | red | |
| nightly-rest | retry `!==` not-run to `&&` | red | |
| nightly-rest | unrecorded `> 0` to `> 1` | red | |
| nightly-rest | truncation 200 to 201 | red (existing test) | |
