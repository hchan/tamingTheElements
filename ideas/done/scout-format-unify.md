---
status: done
added: 2026-12-01
---

# Unify the scout brief format (scout-to-ideas and scout:check)

sim: no | size: S

## Problem

tools/ci/scout-to-ideas.ts parses `## slug` briefs; scout:check parses `- slug ... pool:check exit N` bullets. Scout output has to be written twice.

## Shape
- One format both accept, or a shared parser.
- Test both entry points on the same fixture.
