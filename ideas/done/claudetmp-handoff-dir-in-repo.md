---
status: done
added: 2026-11-30
sim: no
size: small
---

# Handoff dir default lives in ~/claudetmp

`.claude/hooks/stop-agent-pool.sh` reads `TTE_HANDOFF_DIR`, default `$HOME/claudetmp/handoff`. Decide whether the default stays (runtime data) or moves to a gitignored repo path, and document it in docs/OPTIMISTIC-CI.md. Follow-up of claudetmp-scripts-into-repo.
