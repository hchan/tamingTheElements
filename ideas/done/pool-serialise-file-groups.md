---
status: done
added: 2026-12-01
sim: no
size: S
---

# pool:check --claim refuses overlapping non-shared file groups

Problem: two builders touched tools/ci/pool-check*.ts at once and conflicted at merge (rc 4); claims only protect the shared-file list and the sim slot.

Evidence: two pool-check builders, 2026-12-01 evening, merge conflict rc 4.

Fix: `pool:check --claim` accepts `--files` groups and refuses (or warns on) a claim whose files overlap another live claim's files, even when they are not on the shared list.

Test: two claims with an overlapping `--files` path; the second exits with the overlap code and names the holder.
