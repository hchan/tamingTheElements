---
status: done
added: 2026-12-01
---

# merge:queue double "Merge" prefix

sim: no | size: S

## Problem

merge:queue prefixes "Merge " itself, so callers passing "Merge X" get "Merge Merge X" (seen on bef868e, 4fa986f, 30564f3f9).

## Shape
- Strip a leading "Merge " from the subject (or document that callers must not pass it).
- Test: subjects "Merge X (wp)" and "X (wp)" both give "Merge X (wp)".
