---
status: done
added: 2026-11-27
---

# Merge backlog: ideas close-out and hygiene branches

Finished unmerged branches (chunk 06). Markdown only under ideas/; no src/core, goldens or shared files.

| Branch | Commits | Chain | What | Dup | Next |
|---|---|---|---|---|---|
| wt-idea-ship7 | b89c2fb8, b4526775 | unqueued | rig-gen-shared-palette moved to done (already shipped in e39f95267) | no | merge via merge:queue |
| wt-idea-ship8 | 33117594 | unqueued | qa-stat-mismatch to done; epic fight-readability-and-hud link fix | no | merge via merge:queue |
| wt-idea-ui5 | b511d1ef, d866919f | queued | tutorial-and-help to done; epic accessibility-and-onboarding links | no | merge via merge:queue |
| wt-ideas-hygiene | c8aad5a7 | queued | two unstarted ideas back to brainstorm, stun-bar status, epic links (7 files) | no | merge via merge:queue |

Notes: all idea-file moves; low conflict risk, but the epics/ files may collide between ui5, ship8 and hygiene (rename/link edits). Merge sequentially.

What shipped (2026-11-28): ship7 and ship8 were already in main; ui5 epic link repoint (tutorial-and-help to done) applied here; hygiene branch superseded by main's own hygiene (conflicts resolved to main). Branches can be deleted.
