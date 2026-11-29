---
status: done
added: 2026-11-29
---

# Scout prompt: run pool:check on each proposed slug

Process idea for the scout prompt. Before the scout lists a brief as ready, it should run `pnpm pool:check <slug> --files .. --shared .. --sim yes|no` (without `--claim`) for each proposed slug, and drop or mark any that exit 10 (already done), 11 (shared file claimed) or 12 (sim claim held). This stops the coordinator launching briefs that are already done or blocked.

Test: a scout-output check that every proposed slug carries a pool:check result.
