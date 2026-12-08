---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# water-props-shot spec asserts nothing

tests/e2e/water-props-shot.spec.ts only screenshots. Add collectErrors + expect no page errors, and a labelled waitFor that the terrain view draws the water stage (props are painted exactly then).
