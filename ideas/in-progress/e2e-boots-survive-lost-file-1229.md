---
status: in-progress
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# The common e2e boots load once more when a code file is lost to a network change on the first load

## Goal

Now and then the PC network changes while a page loads, one code file is lost and the spec fails. Three specs are protected
(idea flaky-canvas-fits-test-1229). Give the other common boots the same single reload, in one shared place.
