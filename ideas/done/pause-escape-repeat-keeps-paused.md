---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Holding Escape pauses then unpauses

## Problem

The closed-state branch of the pause dialog ignores `e.repeat`, but the open-state branch resumes on any Escape, so holding Escape pauses and then resumes after the OS key-repeat delay.

## Fix

In the open branch, ignore `e.repeat` for resume but still `preventDefault`. Test in pause-dialog.dom.test.ts.
