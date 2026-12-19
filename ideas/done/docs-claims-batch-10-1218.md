---
status: done
added: 2026-12-18
priority: low
---

# Docs claims batch 10: README, ideas README, rules, skills

Pins claims in README.md, ideas/README.md, .claude/rules/*.md and .claude/skills/*/SKILL.md against the real constants, scripts and files (ctl.py env defaults, pool floors and caps, Stop hook limits, wait-until clamps, SIM_VERSION/TEAM_STRIDE, docs links, git tag, skill names). Pinned by `tests/repo/docs-claims-batch-10-1218.test.ts` (28 tests). Test-only; no docs or source changed.

Notes: coordinator-loop says `pacingVerdict` is in tools/ci/pool-check.ts; it is defined in tools/ci/pool-pacing.ts and re-exported by pool-check.ts (claim holds). Done ideas may have front matter keys in any order, so the test checks `status: done` inside the front matter.
