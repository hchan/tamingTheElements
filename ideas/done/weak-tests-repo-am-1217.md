---
status: done
added: 2026-12-17
sim: no
size: S
priority: low
---

# Weak assertions in tests/repo a-m (2026-12-17)

Tightened five weak assertions to exact behaviour: fun-design-duck-names (stated values equal [ms, ms]), data-file-extra-tests-exist (exact map), evidence (one gate-commit reason for a missing gate), all-supers (SKIPS is empty, 24 heroes run), ability-usage (roster parse result). Each fails under one mutation of the code under test.
