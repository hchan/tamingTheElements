---
status: done
added: 2026-11-28
priority: low
sim: no
size: S
---

# builder-check-findings-first

**Goal:** Builders read the idea's "Findings" section before measuring anything.

**Why:** Measurements already recorded in ideas get repeated, wasting builder time and load.

**Acceptance:** Builder brief template and .claude rules say so; a repo test pins the sentence in the template.

**Shipped:** step 2 of .claude/agents/wp-implementer.md now says to read the idea Findings first; pinned by tests/repo/builder-check-findings-first.test.ts.
