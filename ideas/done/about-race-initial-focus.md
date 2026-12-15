---
status: done
added: 2026-12-15
priority: medium
---
# About and Race screens: initial focus

about.ts and race.ts set no focus on mount. They now call `focusHeading` like guide.ts (h1 gets tabindex -1 and focus); unmount removes the node so focus returns to body. Dom tests added in about.dom.test.ts and race.dom.test.ts.
