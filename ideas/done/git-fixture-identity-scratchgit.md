---
status: done
sim: no
size: S
added: 2026-12-08
---

# git-fixture-identity: accept scratchGit

The PC gate went red on fed6b93: `tests/repo/git-fixture-identity.test.ts` flagged the disk-guard tests and `scratch-git-testkit.test.ts` that were migrated to `scratchGit` (they run `git init` with no `helpers/git-fixture` import). `scratchGit` passes `-c user.email=t@t -c user.name=t` on every call, so those files do have a local identity. Add `scratch-git-testkit` to the accepted pattern.
