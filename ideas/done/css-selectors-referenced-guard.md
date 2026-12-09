---
status: done
added: 2026-12-08
---
# CSS selectors referenced guard

Add tests/repo/css-selectors-referenced.test.ts: every `.class` and `#id` selector in main.css (bundled) and src/ui/styles/*.css must appear as a token in some non-test src/**/*.ts file or index.html, so dead CSS (like the removed onlineStrip and heroSlotLabel rules) cannot creep back. Runtime-built prefixes are allowlisted.

Result: guard is green on main, no leftovers found (220 selectors in main.css bundle checked; 6 of them use runtime prefixes).
