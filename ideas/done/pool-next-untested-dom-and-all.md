---
status: done
added: 2026-11-30
sim: no
size: S
---

# pool-next-untested-dom-and-all

Related: pool-check-next-untested-modules. (a) A module with a sibling `<name>.dom.test.ts` / `<name>.test.ts` counts as tested even if the test does not import it (pad-bindings-section.ts was listed). (b) `pool:check --next --all` prints every untested path; default stays capped at 15.
