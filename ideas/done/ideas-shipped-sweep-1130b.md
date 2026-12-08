---
status: done
size: S
added: 2026-11-30
merge: dcd0a7e90
---

# Move the 43 shipped ideas found by ideas:shipped to done

Run pnpm ideas:shipped on main; for each stale idea verify the merge sha on main touched the idea's feature, then git mv to ideas/done with status: done and a merge: <sha> line. Skip any where the merge subject is only a partial slice (leave in brainstorm and say why). ideas-queue, ideas-links and idea-audit tests must pass; fix relative links.
