import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const dir = join(__dirname, '..', '..', '.claude', 'skills')
const skills = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory())

describe('repo skill names', () => {
  it.each(skills.map((s) => s.name))('%s: name matches its directory', (d) => {
    const text = readFileSync(join(dir, d, 'SKILL.md'), 'utf8')
    expect(/^name:\s*(\S+)/m.exec(text)?.[1]).toBe(d)
  })
  it('does not reuse the user-level skill name', () => {
    expect(skills.map((s) => s.name)).not.toContain('careful-cleanup-of-4060-files')
  })
})
