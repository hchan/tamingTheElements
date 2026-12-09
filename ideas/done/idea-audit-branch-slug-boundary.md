---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# idea:audit branch match on slug boundary

`branchActivity` in tools/coord/idea-audit.ts used `.includes(slug)`, so a branch for a longer slug counted as activity for a shorter one. A branch counts only if its name equals the slug or ends with `-<slug>`. Pure `branchMatchesSlug` is exported and tested in tests/repo/idea-audit.test.ts.
