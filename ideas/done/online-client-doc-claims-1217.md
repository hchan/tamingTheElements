---
status: done
added: 2026-12-17
priority: low
---

# Online client and live-lobby runbook doc claims

Checked every src/tools path, bare file name, pnpm script, function and constant name, frame name and command flag cited in docs/ONLINE-CLIENT.md and docs/ONLINE-LIVE-LOBBY-RUNBOOK.md against the repo. No drift found; tests/repo/online-docs-claims.test.ts now pins it (shown failing on deliberate doc drift first).
