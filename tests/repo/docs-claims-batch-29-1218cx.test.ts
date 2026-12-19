import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(__dirname, '..', '..')
const read = (p: string): string => readFileSync(join(root, p), 'utf8')
const doc = read('docs/OPTIMISTIC-CI.md')
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> }

describe('docs/OPTIMISTIC-CI.md claims, batch 29', () => {
  it('every tool file the "What is built" section names exists', () => {
    const files = [
      'always5-metrics.ts', 'pc-gate.ts', 'pc-gate-logic.ts', 'pc-gate-notify.ts', 'merge-queue.ts',
      'merge-queue-pure.ts', 'risk-paths.ts', 'auto-queue-chain.ts', 'redmain-state.ts', 'redmain-bisect.ts',
      'redmain-fix.ts', 'redmain-fix-logic.ts', 'cpu-slot.ts', 'gate-cache.ts', 'check-builder.ts', 'slo-ahead.ts',
      'push-deadline.ts', 'nightly-case-a.ts', 'nightly-pc-gate.ts',
    ]
    for (const f of files) {
      expect(doc, f).toContain(f)
      expect(existsSync(join(root, 'tools/ci', f)), f).toBe(true)
    }
  })

  it('documented pnpm commands exist in package.json', () => {
    for (const s of ['pc:gate', 'pool:check', 'coord:show', 'redmain:fix', 'merge:queue', 'check:pc', 'check:builder', 'always5:metrics', 'queue:chain', 'slo:check', 'coord:tick', 'pool:log']) {
      expect(pkg.scripts[s], s).toBeTypeOf('string')
    }
  })

  it('check:builder runs under cpu-slot', () => {
    expect(pkg.scripts['check:builder']).toContain('cpu-slot.ts')
  })

  it('PC gate timing constants match the doc (30 min, 45 min, 60 min)', () => {
    const src = read('tools/ci/pc-gate-logic.ts')
    expect(src).toContain('SUPERSEDE_PENDING_MS = 30 * 60_000')
    expect(src).toContain('RUNNING_CANCEL_MS = 45 * 60_000')
    expect(src).toContain('STALE_PENDING_MS = 60 * 60_000')
    expect(doc).toContain('`SUPERSEDE_PENDING_MS`')
    expect(doc).toContain('`RUNNING_CANCEL_MS`')
    expect(doc).toContain('`STALE_PENDING_MS`')
  })

  it('heartbeat is 4 h (HEARTBEAT_MIN)', () => {
    expect(read('tools/ci/pc-gate-notify.ts')).toContain('HEARTBEAT_MIN = 4 * 60')
    expect(doc).toContain('`HEARTBEAT_MIN` (4 h)')
  })

  it('pool:check exit codes 20, 22 and 24 map to the named constants', () => {
    expect(read('tools/ci/pool-check-deps.ts')).toContain('EXIT_BLOCKED_BY = 20')
    expect(read('tools/ci/pool-check-running-gate.ts')).toContain('EXIT_GATE_RUNNING = 22')
    expect(read('tools/ci/pool-claim-lock.ts')).toContain('EXIT_CLAIM_LOCK_BUSY = 24')
    for (const n of ['`EXIT_BLOCKED_BY`', '`EXIT_GATE_RUNNING`', '`EXIT_CLAIM_LOCK_BUSY`']) expect(doc).toContain(n)
  })

  it('merge:queue exit 21 is EXIT_NEW_REPO_RED', () => {
    expect(read('tools/ci/mq-rc.ts')).toContain('EXIT_NEW_REPO_RED = 21')
    expect(doc).toContain('`EXIT_NEW_REPO_RED`')
  })

  it('the pool:check exit-code table lists 0 and 10 through 20 and 22 through 25', () => {
    const rows = [...doc.matchAll(/^\s*\| (\d+) \|/gm)].map((m) => Number(m[1]))
    for (const n of [0, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25]) {
      expect(rows, String(n)).toContain(n)
    }
  })

  it('the Stop hook and resubmit-gate.sh exist and the latter is pinned by its test', () => {
    expect(existsSync(join(root, '.claude/hooks/stop-agent-pool.sh'))).toBe(true)
    expect(existsSync(join(root, 'tools/ci/resubmit-gate.sh'))).toBe(true)
    expect(existsSync(join(root, 'tests/repo/resubmit-gate.test.ts'))).toBe(true)
    expect(doc).toContain('tests/repo/resubmit-gate.test.ts')
  })

  it('the exit-code test the doc cites exists', () => {
    expect(existsSync(join(root, 'tests/repo/optimistic-ci-doc-exit-codes.test.ts'))).toBe(true)
  })

  it('the switch table names the five .on switches', () => {
    for (const s of ['always5-metrics.on', 'pc-gate.on', 'optimistic-merge.on', 'agent-pool.on', 'red-main.on']) {
      expect(doc, s).toContain(`.claude/${s}`)
    }
  })

  it('the SLO table lists the seven stages', () => {
    for (const s of ['gate', 'nightly', 'push', 'merge', 'lanes', 'rest', 'detect']) {
      expect(doc, s).toMatch(new RegExp(`^\\| ${s} \\|`, 'm'))
    }
  })

  it('the pc-gate notify log path default and override are documented and used', () => {
    expect(doc).toContain('$HOME/claudetmp/pc-gate-notify.log')
    expect(doc).toContain('TTE_GATE_NOTIFY_FILE')
    expect(read('tools/ci/pc-gate-notify.ts')).toContain('TTE_GATE_NOTIFY_FILE')
  })
})
