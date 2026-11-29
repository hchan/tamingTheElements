---
status: done
added: 2026-11-29
---

# Written verify protocol for e2e reds (docs/TESTING.md plus nightly checklist)

sim: no | size: small | blocked-by: none

Write the "Fix means verified on main" loop down as a short section in `docs/TESTING.md`, and have the nightly fix job print it as a checklist per red:

1. Classify: 3 runs on the unfixed base (always red = real, mixed = flake, green = not reproducible).
2. Write one root-cause line before editing.
3. After the fix: 5 of 5 green on the branch.
4. After merge: 3 of 3 green on merged main (same specs, through the e2e router).
5. Cap 3 rounds, then report needs-human.

A repo test should pin that the section exists and the checklist text is printed (the job output, not the doc, is what an agent actually sees).
