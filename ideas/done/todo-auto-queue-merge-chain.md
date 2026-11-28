---
status: done
shipped: 2026-11-27 tools/ci/auto-queue-chain.ts (pure core in auto-queue-chain-pure.ts, tests/repo/auto-queue-chain.test.ts); package.json script and REPO-MAP line pending coordinator
added: 2026-11-27
---

# Auto-queue helper for finished wt-* branches

- Goal: Finished wt-* branches with commits not on main and in no merge chain get appended to the next chain automatically, instead of sitting unmerged.
- Next step: Write a script that lists wt-* branches ahead of main (git cherry / rev-list), drops those already named in a chain or in queue.md, and appends the rest to the next chain. Today chains are hand-written ~/claudetmp/chainN.sh files.
- Files likely touched: tools/coord/auto-queue.ts (new), package.json script, tests/repo test for the pure branch filter, docs note in docs/OPTIMISTIC-CI.md
- Size: M
- Sim-blocked: no
- Shared files: package.json, docs/REPO-MAP.md (one line), queue.md format
