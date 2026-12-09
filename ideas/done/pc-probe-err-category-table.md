---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# pc-probe errCategory table test

tools/ci/pc-probe.ts errCategory has no direct test. Add tests/repo/pc-probe-err-category.test.ts pinning real ssh stderr lines to categories, plus one probe() case with banner failures giving ssh-throttled.
