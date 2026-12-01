---
status: done
size: S
sim: no
added: 2026-11-30
---

# pool:check blocked-by free-text values

Free-text `blocked-by` values (`owner`, `backend`) hide ideas from `pool:check --next` but do not refuse claims. Mixed values (a slug plus free text) are also unspecified.

**Acceptance:** an end-to-end CLI test shows `pool:check <slug> --claim` refuses an idea with a free-text or mixed `blocked-by`, the behaviour for mixed values is decided and tested, and `docs/TESTING.md` documents it.
