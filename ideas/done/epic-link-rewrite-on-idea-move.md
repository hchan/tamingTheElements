---
status: done
added: 2026-11-28
---

# Rewrite epic links when an idea file moves between folders

## Goal
When an idea moves between brainstorm, in-progress and done, rewrite relative links to it in other ideas and epics. Add a test that fails on dangling idea links.

## Why
Status moves leave dead links such as `../brainstorm/x.md` after x lands in done.

## Size
Small (move helper or ideas tooling plus a repo test).

## Sim-blocked
no

## Shared files
ideas/ tooling; the ideas-queue test.

Shipped 2026-11-28: tools/ci/idea-relink.ts (`tsx tools/ci/idea-relink.ts [--check]`, rewrites stale idea links in ideas/ and known-red.json "idea" paths; not wired into package.json or the claim script) with tests/repo/idea-relink.test.ts (fails on dangling idea links). Fixed 86 stale links and 2 dead ones.
