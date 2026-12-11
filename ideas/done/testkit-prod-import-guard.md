# testkit-prod-import-guard

status: done
priority: medium
sim: no
size: S
added: 2026-12-08

Production code under src must never import a test kit or src/testing. Added tests/repo/testkit-prod-imports.test.ts
scanning non-test src/**/*.ts for imports of *testkit / *test-kit / memory-store-kit / online-quick-kit and src/testing paths.
Files named `*-kit.ts` or `*testkit.ts` are kits themselves and skipped; online-quick-kit.ts (imports src/testing/net fakes)
is one, since only *.test.ts files import it.
