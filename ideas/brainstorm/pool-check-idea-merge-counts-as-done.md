---
status: idea
added: 2026-11-29
---

# pool:check treats the merge of an idea-filing commit as the idea being done

`pnpm pool:check <slug> --claim` returns code 10 ("merged: Merge Idea: <slug>") for a slug whose only merge is the commit that filed the idea file,
so a freshly filed idea cannot be claimed. Seen with online-result-chat-arena-viewport-red (2026-11-29).

- Decide "done" from `ideas/done/<slug>.md` existing (or a merge touching non-`ideas/` paths), not from any merge subject that mentions the slug.
- Test in tests/repo that fails without the change. Files: tools/ci/pool-check.ts and its test.
