#!/usr/bin/env node
// Claude Code hook: 팀 일관성 검사(scripts/check-consistency.mjs)를 Claude가 일하는 그 자리에 연결한다.
//   SessionStart            팀 컨텍스트 지도를 Claude에게 넣는다 (지금 있는 공용 코드, 파트별 공개 API, 화면 기준, 같은 모양 목록)
//   PostToolUse(Edit|Write) 방금 고친 파일을 검사한다. 오류는 고치라고 돌려보내고, 경고는 참고로 붙인다.
//                           지금 브랜치의 파트 밖 파일이면 알린다 (세션마다 파일당 한 번).
//   Stop                    커밋 안 한 src/ 변경을 다른 화면과 비교해 검사한다. 오류면 한 번 돌려보내고, 경고는 사람에게 보여 준다.
// 검사 장치가 없는 브랜치이거나 검사가 실패하면 조용히 통과한다. 최종 방어선은 CI(npm run consistency)다.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const LIMIT = 25

const input = (() => {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}')
  } catch {
    return {}
  }
})()
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()
const print = (value) => process.stdout.write(typeof value === 'string' ? value : JSON.stringify(value))

async function load() {
  const cli = join(root, 'scripts/check-consistency.mjs')
  if (!existsSync(cli)) return null
  const [check, rules, context] = await Promise.all(
    ['scripts/check-consistency.mjs', 'scripts/consistency/rules.mjs', 'scripts/consistency/context.mjs'].map(
      (p) => import(pathToFileURL(join(root, p)).href),
    ),
  )
  return { check, rules, context }
}

/** scripts/check-design-usage.mjs(대괄호 임의값, 색 값, style)의 결과 중 files에 든 것만 */
function designUsage(files) {
  const script = join(root, 'scripts/check-design-usage.mjs')
  if (!existsSync(script) || !files.length) return []
  let output = ''
  try {
    execFileSync(process.execPath, [script], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return []
  } catch (error) {
    output = `${error.stdout ?? ''}${error.stderr ?? ''}`
  }
  const wanted = new Set(files)
  const found = []
  for (const line of output.split('\n')) {
    const m = /^(\S+):(\d+)\s+(.+?)\s+←\s+(.+)$/.exec(line.trim())
    if (m && wanted.has(m[1].split(sep).join('/'))) {
      found.push({ file: m[1], line: Number(m[2]), level: 'error', rule: '토큰 밖 값', message: `${m[3]}: ${m[4]}`, ref: 'AGENTS.md CRITICAL, DESIGN.md' })
    }
  }
  return found
}

/** 세션마다 한 번만 알릴 것을 기억한다 */
function once(key) {
  const file = join(tmpdir(), `kift-consistency-${String(input.session_id ?? 'session').replace(/\W/g, '')}.json`)
  let seen = []
  try {
    seen = JSON.parse(readFileSync(file, 'utf8'))
  } catch {}
  if (seen.includes(key)) return false
  try {
    writeFileSync(file, JSON.stringify([...seen, key]))
  } catch {}
  return true
}

async function main() {
  const mods = await load()
  if (!mods) return
  const { check, rules, context } = mods
  const event = input.hook_event_name

  if (event === 'SessionStart') {
    const { project, branch, part, findings } = check.run({ root })
    print(context.buildContext(project, { findings, branch, part }))
    return
  }

  if (event === 'PostToolUse') {
    const abs = input.tool_input?.file_path
    if (!abs) return
    const file = relative(root, abs).split(sep).join('/')
    if (file.startsWith('..')) return
    const { project, part, findings } = check.run({ root, files: [file] })
    const all = [...findings, ...designUsage([file])]
    for (const f of rules.checkPartScope(part, check.withoutIgnored(root, [file]), project)) {
      if (once(`part:${f.file}`)) all.push(f)
    }
    if (!all.length) return
    const text = check.formatFindings(rules.sortFindings(all), { limit: LIMIT })
    if (all.some((f) => f.level === 'error')) {
      print({ decision: 'block', reason: `방금 고친 ${file}이 팀 기준과 어긋나요. 오류를 고친 뒤 계속하세요.\n${text}` })
    } else {
      print({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `[팀 일관성] ${file}\n${text}` } })
    }
    return
  }

  if (event === 'Stop') {
    if (input.stop_hook_active) return // 한 번 돌려보낸 뒤에는 통과 (무한 반복 방지)
    const changed = check.withoutIgnored(root, check.uncommittedFiles(root)).filter((f) => /^src\/.+\.(vue|js)$/.test(f))
    if (!changed.length) return
    const { project, part, findings } = check.run({ root, files: changed })
    const all = rules.sortFindings([
      ...findings,
      ...designUsage(changed),
      ...rules.checkPartScope(part, check.withoutIgnored(root, check.uncommittedFiles(root, { includeDeleted: true })), project),
    ])
    if (!all.length) return
    const text = check.formatFindings(all, { limit: LIMIT })
    if (all.some((f) => f.level === 'error')) {
      print({ decision: 'block', reason: `팀 일관성 검사에서 오류가 나왔어요 (바뀐 파일 ${changed.length}개). 고친 뒤 끝내세요.\n${text}` })
    } else {
      print({ systemMessage: `팀 일관성 검사 (바뀐 파일 ${changed.length}개)\n${text}` })
    }
  }
}

main().catch(() => {})
