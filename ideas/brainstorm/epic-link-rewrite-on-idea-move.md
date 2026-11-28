---
status: idea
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
