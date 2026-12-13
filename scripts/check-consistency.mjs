// 팀 일관성 검사: 파트마다 따로 만든 화면과 코드가 같은 기준(AGENTS.md, docs/ARCHITECTURE.md, DESIGN.md)으로 맞물리는지 본다.
// CLI와 scripts/hooks/에서 같은 검사를 쓴다.
//
//   npm run consistency                  src 전체. 오류가 있으면 실패한다 (CI)
//   npm run consistency -- --changed     내 브랜치에서 바뀐 파일만 + 파트 범위(브랜치 feature-<파트>-*) 확인
//   npm run consistency -- src/a.vue     지정한 파일만
//   npm run consistency:context          팀 컨텍스트 지도 (지금 있는 공용 코드, 파트별 공개 API, 화면 기준)
//   npm run consistency -- --docs        하네스 문서 검사 (문서 속 경로, 스킬 이름, 절·ADR·협의 번호, npm 명령)
//   --json                               결과를 JSON으로
//
// 규칙 목록과 이유: scripts/consistency/rules.mjs, docs.mjs. 사람용 설명: docs/HARNESS.md 8절.
import { execFileSync } from 'node:child_process'
import { relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildContext } from './consistency/context.mjs'
import { checkDocs, loadDocs } from './consistency/docs.mjs'
import { loadProject } from './consistency/project.mjs'
import { analyze, checkPartScope, partFromBranch, sortFindings } from './consistency/rules.mjs'

export function git(root, args, input) {
  try {
    const output = execFileSync('git', args, { cwd: root, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] })
    return output.replace(/\r?\n$/, '') // porcelain의 첫 공백도 상태 코드다.
  } catch {
    return ''
  }
}

const paths = (s) => s.split('\0').filter(Boolean)

/** 커밋하지 않은 파일 (새 파일 포함). 지운 파일은 빼고 돌려준다. */
export function uncommittedFiles(root, { includeDeleted = false } = {}) {
  // 이름 변경은 삭제와 추가로 받는다. 파일명 안의 공백, 줄바꿈, ' -> '는 그대로 둔다.
  return paths(git(root, ['status', '--porcelain=v1', '-z', '-uall', '--no-renames']))
    .filter((l) => includeDeleted || !l.slice(0, 2).includes('D'))
    .map((l) => l.slice(3))
}

/** develop에서 갈라진 뒤 이 브랜치에서 바뀐 파일 */
export function branchFiles(root) {
  const base = git(root, ['merge-base', 'HEAD', 'origin/develop']) || git(root, ['merge-base', 'HEAD', 'develop'])
  return base ? paths(git(root, ['diff', '--name-only', '-z', '--diff-filter=d', `${base}...HEAD`])) : []
}

/** .gitignore 대상(개인 설정 등)을 뺀다 */
export function withoutIgnored(root, files) {
  if (!files.length) return files
  const ignored = new Set(paths(git(root, ['check-ignore', '-z', '--stdin'], files.join('\0') + '\0')))
  return files.filter((f) => !ignored.has(f))
}

export function run({ root, files = null, changed = false }) {
  const project = loadProject(root)
  const branch = git(root, ['branch', '--show-current'])
  const part = partFromBranch(branch, project.features)
  let scope = null
  let partFindings = []
  if (changed) {
    const touched = withoutIgnored(root, [...new Set([...branchFiles(root), ...uncommittedFiles(root)])])
    scope = new Set(touched)
    partFindings = checkPartScope(part, touched, project)
  } else if (files) {
    scope = new Set(files)
  }
  const findings = sortFindings([...analyze(project, { scope }), ...partFindings])
  return { project, branch, part, findings, scope }
}

const WARN_NOTE = '경고: 다른 파트의 화면·코드와 어긋날 수 있어요. 고치거나, 일부러라면 이유를 PR에 적어요.'

export function formatFindings(findings, { limit = Infinity, title = '일관성 검사', command = 'npm run consistency', warnNote = WARN_NOTE } = {}) {
  const errors = findings.filter((f) => f.level === 'error')
  const warns = findings.filter((f) => f.level === 'warn')
  const row = (f) => `  ${f.file}:${f.line}  [${f.rule}] ${f.message}${f.fix ? ` → ${f.fix}` : ''}${f.ref ? ` (${f.ref})` : ''}`
  const out = [`${title}: 오류 ${errors.length}, 경고 ${warns.length}`]
  let shown = 0
  const section = (title, list) => {
    if (!list.length || shown >= limit) return
    out.push(title)
    for (const f of list.slice(0, limit - shown)) out.push(row(f))
    shown += Math.min(list.length, limit - shown)
  }
  section('오류: 고친 뒤 끝내요. CI에서도 실패해요.', errors)
  section(warnNote, warns)
  if (findings.length > shown) out.push(`  … 그 밖에 ${findings.length - shown}건 (${command})`)
  return out.join('\n')
}

function main() {
  const args = process.argv.slice(2)
  const root = process.cwd()
  if (args.includes('--docs')) {
    const input = loadDocs(root)
    const findings = checkDocs(input)
    if (args.includes('--json')) console.log(JSON.stringify({ findings }, null, 2))
    else if (findings.length) {
      console.log(formatFindings(findings, {
        title: '문서 검사',
        command: 'npm run consistency -- --docs',
        warnNote: '경고: 기능 폴더 안내나 src 아래 경로예요. 하네스 CI는 막지 않아요. 파트 담당자에게 알리거나 고쳐요.',
      }))
    } else console.log(`문서 검사: 문제 없어요 (문서 ${input.docs.size}개).`)
    if (findings.some((f) => f.level === 'error')) process.exitCode = 1
    return
  }
  if (args.includes('--context')) {
    const { project, branch, part, findings } = run({ root })
    console.log(buildContext(project, { findings, branch, part }))
    return
  }
  const files = args.filter((a) => !a.startsWith('--')).map((f) => relative(root, resolve(root, f)).split('\\').join('/'))
  const { findings, project, scope } = run({ root, changed: args.includes('--changed'), files: files.length ? files : null })
  if (args.includes('--json')) {
    console.log(JSON.stringify({ findings }, null, 2))
  } else if (findings.length) {
    console.log(formatFindings(findings))
  } else {
    const count = scope ? scope.size : [...project.files.keys()].filter((f) => /\.(vue|js)$/.test(f)).length
    console.log(`일관성 검사: 문제 없어요 (파일 ${count}개).`)
  }
  if (findings.some((f) => f.level === 'error')) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
