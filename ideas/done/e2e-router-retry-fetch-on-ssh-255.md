---
status: done
added: 2026-11-30
---

# e2e-router-retry-fetch-on-ssh-255

When the result fetch fails with ssh exit 255 after the tests passed, tools/ci/e2e-route.ts exits 3 "died before report". Retry the fetch (a few attempts with a short delay) before giving up, and add a test with a fake fetch that fails once with 255.

Size: S. Non-sim. Filed from followups-1130g.
