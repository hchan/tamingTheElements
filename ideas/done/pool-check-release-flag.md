---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
---

# pool-check-release-flag

**Goal:** Add `pnpm pool:check --release <slug>` that drops a claim.

**Why:** No release exists today, so a claim from a dead or abandoned agent blocks others (exit 11/12) until hand-edited.

**Acceptance:** A test claims a slug, releases it, and a second claim succeeds; releasing an unknown slug exits non-zero with a clear message.

**Shipped:** `pnpm pool:check --release <slug>` drops a slug's claims (exit 2 with a message if none); `releaseClaims` now returns the count; test added.
