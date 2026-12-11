# gate:fast starved by balance runs

Result: long balance/sim jobs now take at most slots-1 cpu slots (isLongJob in tools/ci/cpu-slot.ts, test in tests/repo/cpu-slot.test.ts), so gate:fast always finds a free slot. (Original idea file was not present on this branch.)
