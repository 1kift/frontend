// 편집 전에는 누락된 경로와 저장소 밖 경로도 거부해야 한다. 편집 후 검사와 같은 입력을 사용한다.
import { lstatSync, realpathSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { git } from '../check-consistency.mjs'
import { loadProject } from '../consistency/project.mjs'
import { ownerOf, partFromBranch, REGISTRATION_FILES } from '../consistency/rules.mjs'

export function edits(input) {
  const tool = input.tool_input ?? {}
  if (input.tool_name !== 'apply_patch') {
    const path = tool.file_path ?? tool.notebook_path ?? tool.path ?? tool.target_file
    return path ? [{ path, kind: input.tool_name, before: tool.old_string, after: tool.new_string }] : []
  }
  const changes = []
  let change
  for (const line of (tool.command ?? '').split(/\r?\n/)) {
    const header = /^\*\*\* (Add File|Update File|Delete File|Move to): (.*)$/.exec(line)
    if (header) {
      const [, kind, path] = header
      if (kind === 'Move to' && change) change.moved = true
      change = { kind, path, before: '', after: '' }
      changes.push(change)
    } else if (/^\s*\*\*\* (?:Add File|Update File|Delete File|Move to)/.test(line)) return []
    else if (change && line.startsWith('-')) change.before += line.slice(1) + '\n'
    else if (change && line.startsWith('+')) change.after += line.slice(1) + '\n'
  }
  return changes
}

// 아직 없는 파일과 상위 디렉터리도 검사하고, 링크를 통한 다른 폴더 편집은 거부한다.
function projectPath(root, cwd, path) {
  if (!path || path.trim() !== path || path.includes('\0')) return null
  const absolute = resolve(cwd, path)
  const base = realpathSync(cwd)
  const target = absolute.startsWith(cwd + sep) ? resolve(base, relative(cwd, absolute)) : absolute
  const file = relative(root, target)
  if (!file || isAbsolute(file) || file.split(sep)[0] === '..') return null
  let current = root
  for (const item of file.split(sep)) {
    if (item.toLowerCase() === '.git') return null
    current = join(current, item)
    if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) return null
  }
  return file.split(sep).join('/')
}

function registration(file, part, pages, { kind, moved, before, after }) {
  if (!['Update File', 'Edit'].includes(kind) || moved || typeof before !== 'string' || !after) return false
  // 기능 PR에서는 기존 등록을 보존하고, 자기 파트의 등록만 더할 수 있다.
  let rest
  if (file === 'src/mocks/handlers/index.js') {
    const ownImport = new RegExp(`^\\s*import\\s*\\{\\s*${part}Handlers\\s*\\}\\s*from\\s*['"]\\./${part}(?:\\.js)?['"];?[^\\S\\n]*(?:\\n|$)`, 'gm')
    const spread = new RegExp(`(?:,\\s*\\.\\.\\.${part}Handlers\\b|\\.\\.\\.${part}Handlers\\b(?:,\\s*)?)`, 'g')
    rest = after.replace(ownImport, '').replace(spread, '')
  } else {
    const route = /^\s*\{\s*path:\s*['"][^'"\n]+['"],\s*name:\s*['"][\w-]+['"],\s*component:\s*\(\)\s*=>\s*import\(['"]@\/(pages\/[\w-]+\.vue)['"]\),?\s*(?:meta:\s*\{\s*requiresAuth:\s*true\s*\},?\s*)?\},?[^\S\n]*(?:\n|$)/gm
    rest = after.replace(route, (line, page) => pages.includes('src/' + page) ? '' : line)
  }
  return rest !== after && rest.trim() === before.trim()
}

// AGENTS.md "작업 분담". 공용 브랜치에서도 하네스와 일반 공용 코드는 섞지 않는다.
function harnessFile(file) {
  return /^(?:AGENTS|CLAUDE|DESIGN)\.md$/i.test(file)
    || /^(?:docs|\.agents|\.claude|\.codex|\.github|scripts\/(?:hooks|consistency))\//i.test(file)
    || /^scripts\/(?:check-consistency|check-design-usage|gen-tokens)(?:\.test)?\.m?js$/i.test(file)
}

export function editDenial(root, input, user) {
  if (!user) return '편집 전에 분담 표에 등록한 이름이나 하네스 역할(harness)을 한 줄로 입력해 주세요.'
  const branch = git(root, ['branch', '--show-current'])
  const shared = /^feature-shared-.+/.test(branch)
  const harness = user.name === 'harness'
  // 다 같이 점검할 때 쓰는 역할. 파일 범위만 풀고 브랜치, 생성 파일, 저장소 경계는 똑같이 지킨다.
  const all = user.name === 'all'
  if (harness && !shared) return '하네스 작업은 feature-shared-* 브랜치에서만 할 수 있어요.'
  if (all && !/^(?:feature|fix)-.+/.test(branch)) return '전체 점검도 feature-* 또는 fix-* 브랜치에서만 편집할 수 있어요.'
  // Bash에서 이 검사까지 전달하는 명령은 디자인 토큰 생성뿐이다.
  if (input.tool_name === 'Bash') return harness || all ? null : '디자인 토큰은 harness 역할로 생성해 주세요.'

  const project = loadProject(root)
  const part = partFromBranch(branch, project.features)
  if (!shared && !all && (!user.parts.includes(part) || branch.endsWith('-'))) {
    return '담당 파트(' + user.parts.join(', ') + ')의 feature-<파트>-* 또는 fix-<파트>-* 브랜치나 공용 feature-shared-* 브랜치에서 작업해 주세요.'
  }
  const changes = edits(input)
  if (!changes.length) return '편집 경로를 확인할 수 없어요.'
  for (const change of changes) {
    const file = projectPath(root, input.cwd || root, change.path)
    if (!file) return '저장소 안의 실제 파일 경로만 편집할 수 있어요.'
    if (file.toLowerCase() === 'src/styles/tokens.css') return 'tokens.css는 자동 생성 파일이에요.'
    if (all) continue
    if (harnessFile(file)) {
      if (harness) continue
      return file + ' 편집은 새 세션에서 harness 역할로 시작해 주세요.'
    }
    if (harness) return file + ' 파일은 하네스 범위 밖이에요.'
    // 대소문자를 구별하지 않는 파일 시스템과 페이지 소유권 중복도 고려한다.
    const lower = file.toLowerCase()
    const pages = [...project.featureDocs.values()].flatMap(doc => doc.pages)
    const matches = pages.filter(page => page.toLowerCase() === lower)
    if (matches.length > 1 || (matches.length && matches[0] !== file)) return '페이지 소유권과 파일 이름을 확인해 주세요.'
    const owner = ownerOf(file, project)
    if (shared) {
      if (!owner && !/^src\/features(?:\/|$)/.test(lower) && !ownerOf(lower, project)) continue
    } else if (owner === part) continue
    else if (REGISTRATION_FILES.has(file)) {
      if (registration(file, part, project.featureDocs.get(part).pages, change)) continue
      return file + '에서는 자기 파트의 등록만 추가할 수 있어요.'
    }
    return file + '은(는) 현재 ' + part + ' 브랜치의 편집 범위 밖이에요.'
  }
}
