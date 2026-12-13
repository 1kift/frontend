import { createHash } from 'node:crypto'
import { realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { formatFindings, run, uncommittedFiles, withoutIgnored } from '../check-consistency.mjs'
import { designProblems } from '../check-design-usage.mjs'
import { buildContext } from '../consistency/context.mjs'
import { checkPartScope, sortFindings } from '../consistency/rules.mjs'

export function sessionContext(root) {
  const { project, ...state } = run({ root })
  return buildContext(project, state)
}

export function editedFiles(root, input) {
  const tool = input.tool_input ?? {}
  const paths = []
  if (input.tool_name === 'apply_patch') {
    // 한 패치에 여러 파일과 이동 전후의 경로가 모두 들어올 수 있다.
    for (const match of tool.command?.matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm) ?? []) {
      paths.push(match[1])
    }
  } else {
    const file = tool.file_path ?? tool.path ?? tool.target_file
    if (file) paths.push(file)
  }
  if (!paths.length) return uncommittedFiles(root, { includeDeleted: true })
  // 도구가 보내는 cwd는 심볼릭 링크일 수 있다 (macOS의 /var와 /private/var 등).
  // 이동·삭제된 파일은 사라져도 경로 검사를 할 수 있도록 기준 폴더만 해석한다.
  const cwd = input.cwd || root
  const base = realpathSync(cwd)
  const files = new Set()
  for (const path of paths) {
    const absolute = resolve(cwd, path)
    const normalized = absolute.startsWith(cwd + sep) ? resolve(base, relative(cwd, absolute)) : absolute
    const file = relative(root, normalized).split(sep).join('/')
    if (file && !isAbsolute(file) && file !== '..' && !file.startsWith('../')) files.add(file)
  }
  return withoutIgnored(root, [...files])
}

// 같은 세션에서 같은 파일의 파트 경고는 한 번만 보낸다. 경로와 세션 ID는 디스크에 남기지 않는다.
function firstWarning(root, session, file) {
  if (!session) return true
  const id = createHash('sha256').update(JSON.stringify([root, session, file])).digest('hex')
  try {
    writeFileSync(join(tmpdir(), 'kift-scope-' + id), '', { flag: 'wx' })
    return true
  } catch (error) {
    return error.code !== 'EEXIST'
  }
}

export function checkFiles(root, files, session) {
  if (!files.length) return
  const { project, part, findings, scope } = run({ root, files })
  for (const item of checkPartScope(part, files, project)) {
    if (firstWarning(root, session, item.file)) findings.push(item)
  }
  for (const { file, line, value, why } of designProblems(root, scope)) {
    findings.push({ file, line, level: 'error', rule: '토큰 밖 값', message: value + ' ← ' + why })
  }
  if (!findings.length) return
  return {
    error: findings.some((item) => item.level === 'error'),
    text: formatFindings(sortFindings(findings), { limit: 25 }),
  }
}
