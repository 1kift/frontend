// 이름과 파트는 docs/HARNESS.md 5절 분담 표에서만 읽는다.
import { createHash } from 'node:crypto'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readAssignments } from '../consistency/project.mjs'

const hash = value => createHash('sha256').update(value).digest('hex')
export const question = '이름이 어떻게 되세요? 본인 이름을 한 줄로 입력해 주세요. 하네스 작업은 이름 대신 harness를 입력해 주세요.'

// 이름 대신 한 줄로 입력하는 역할. 편집 범위는 edit-scope.mjs가 정한다.
const ROLES = ['harness', 'all']

function assignments(root) {
  const team = new Map(ROLES.map(role => [role, []]))
  let doc
  try {
    doc = readFileSync(join(root, 'docs/HARNESS.md'), 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return team
    throw error
  }
  for (const { part, names } of readAssignments(doc)) {
    for (const name of names) {
      if (ROLES.includes(name)) continue
      if (!team.has(name)) team.set(name, [])
      team.get(name).push(part)
    }
  }
  return team
}

// 저장소·도구·세션별로 확인한 이름의 해시만 보관한다. 프롬프트 원문은 기록하지 않는다.
export function member(root, client, input) {
  const { session_id: id, hook_event_name: event, source } = input
  if (!id) return null
  const key = hash(JSON.stringify([root, client, id]))
  const file = join(tmpdir(), 'kift-member-' + key)
  if (event === 'SessionStart' && !['resume', 'compact'].includes(source)) {
    rmSync(file, { force: true })
    return null
  }
  const team = assignments(root)
  const digest = name => hash(key + name)
  try {
    const saved = readFileSync(file, 'utf8')
    for (const [name, parts] of team) {
      if (saved === digest(name)) return { name, parts }
    }
    return null
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (event !== 'UserPromptSubmit') return null
  const text = input.prompt?.trim().normalize()
  const name = text?.replace(/^이름[ \t]*[:：][ \t]*/, '')
  if (ROLES.includes(name) && text !== name) return null
  if (!team.has(name)) return null
  writeFileSync(file, digest(name), { mode: 0o600, flag: 'wx' })
  return { name, parts: team.get(name) }
}

export function memberContext(user) {
  if (!user) return '읽기만 가능해요. 먼저 사용자에게 물어보세요. “' + question + '”'
  if (user.name === 'harness') return '하네스 전용 세션이에요. feature-shared-* 브랜치에서 하네스 파일만 편집하세요. 역할 변경은 새 세션에서 하세요.'
  if (user.name === 'all') return '전체 점검 세션이에요. feature-*나 fix-* 브랜치에서 기능·공용·하네스 파일을 모두 편집할 수 있어요. 역할 변경은 새 세션에서 하세요.'
  return user.name + ' 님의 담당 파트는 ' + user.parts.join(', ') +
    '예요. 담당 브랜치에서는 그 파트만, feature-shared-*에서는 하네스를 제외한 공용 파일만 편집하세요. 담당자 변경은 새 세션에서 하세요.'
}
