// 하네스 문서 검사: 문서가 가리키는 파일, 스킬, 절, ADR, 백엔드 협의 번호, npm 명령이 실제로 있는지 본다.
// 같은 사실을 여러 문서에 적으면 한 곳만 고쳐져서 어긋난다 (docs/HARNESS.md 1절 원칙 7). 남은 참조를 기계로 잡는다.
//
//   npm run consistency -- --docs     오류가 있으면 실패한다 (CI: .github/workflows/harness.yml)
//
// checkDocs는 문서 내용과 경로 목록만 받는 순수 함수라서 테스트에서 가짜 저장소로 쓸 수 있다.
import { readdirSync, readFileSync, readlinkSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, posix, relative, sep } from 'node:path'
import { question } from '../hooks/member.mjs'
import { sortFindings } from './rules.mjs'

/** 하네스가 동작하려면 있어야 하는 문서. docs/FOUNDATION.md는 공통 기반 작업이 끝나면 여기서도 뺀다. */
export const REQUIRED_FILES = ['AGENTS.md', 'CLAUDE.md', 'DESIGN.md', 'docs/PRD.md', 'docs/ARCHITECTURE.md', 'docs/ADR.md', 'docs/API.md', 'docs/HARNESS.md', 'docs/FOUNDATION.md']
/** 공통 기반 작업(docs/FOUNDATION.md 2)에서 추가될 npm 명령. package.json에 생기면 여기서 지운다. */
export const PLANNED_SCRIPTS = new Set(['lint', 'lint:fix', 'format', 'format:check'])

const AGENTS_MAX_LINES = 150 // docs/HARNESS.md 1절 원칙 3
const SKILLS_LINK = '../.agents/skills' // docs/HARNESS.md 2절
const FEATURE_ROWS = ['고칠 수 있는 파일', '상태'] // 훅과 일관성 검사가 읽는 기능 안내 항목 (project.mjs)
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage'])
// 저장소 경로로 읽는 첫 폴더. 그 밖의 백틱(`index.js`, `/api` 등)은 경로로 보지 않는다.
const ROOTS = /^(?:src|docs|scripts|public|\.agents|\.claude|\.codex|\.github)\//
const NOT_PATH = /[<>*{}…$\s|?#&@[\]()'",;]/
// 저장소에 없는 것이 맞는 경로를 적은 줄: 앞으로 만들 파일, 커밋하지 않는 개인 파일,
// 기능 안내의 "고칠 수 있는 파일"(아직 만들지 않은 파일도 편집 범위로 적는다)
const NOT_IN_REPO = /만들 때|예정|추가될|생기면|나중에|커밋하지 않|커밋 안 됨|^\|\s*고칠 수 있는 파일\s*\|/
const NUM = String.raw`\d+(?:-\d+)?`
const NUMBERED = { HARNESS: 'docs/HARNESS.md', ARCHITECTURE: 'docs/ARCHITECTURE.md', FOUNDATION: 'docs/FOUNDATION.md' }
const NAMED = { AGENTS: 'AGENTS.md', CLAUDE: 'CLAUDE.md', DESIGN: 'DESIGN.md', README: 'README.md', PRD: 'docs/PRD.md', API: 'docs/API.md', ADR: 'docs/ADR.md', ...NUMBERED }
const SECTION_REF = new RegExp(String.raw`(HARNESS|ARCHITECTURE|FOUNDATION)(?:\.md)?\`?\s*(${NUM}(?:\s*[~·]\s*${NUM})*)(?![\d-])`, 'g')
const NAMED_REF = /`?(?:docs\/)?(AGENTS|CLAUDE|DESIGN|README|PRD|API|ADR|ARCHITECTURE|HARNESS|FOUNDATION)\.md`?(?:의)?\s*"([^"]+)"/g
const REF = 'docs/HARNESS.md 1절 원칙 7'

// 결정 기록은 그때의 경로와 스킬 이름을 그대로 둔다 (확정된 ADR은 고치지 않는다).
const isHistory = (file) => file === 'docs/ADR.md'
// 할 일 목록은 앞으로 만들 파일을 적는다.
const isPlan = (file) => file === 'docs/FOUNDATION.md'
// 기능 폴더 안내는 파트 담당자가 고친다. 하네스 CI를 막지 않고 알리기만 한다.
const isPartDoc = (file) => file.startsWith('src/')

function* walk(root, dir = '') {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue
    const rel = dir ? `${dir}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      yield `${rel}/`
      yield* walk(root, rel)
    } else {
      yield rel
      // 링크(.claude/skills)는 따라 들어가지 않고, 가리키는 곳이 폴더면 폴더로도 센다.
      if (entry.isSymbolicLink() && statSync(join(root, rel), { throwIfNoEntry: false })?.isDirectory()) yield `${rel}/`
    }
  }
}

/** 디스크에서 읽어 checkDocs에 넘긴다. 문서는 모든 .md와 docs/ 아래 .html이다. */
export function loadDocs(root, platform = process.platform) {
  const paths = new Set(walk(root))
  const docs = new Map()
  for (const p of paths) {
    if (/\.md$/i.test(p) || /^docs\/.+\.html$/i.test(p)) docs.set(p, readFileSync(join(root, p), 'utf8'))
  }
  let scripts = new Set()
  try {
    scripts = new Set(Object.keys(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts ?? {}))
  } catch {
    // package.json이 없으면 npm 명령은 모두 없는 것으로 본다.
  }
  const skillsPath = join(root, '.claude/skills')
  let skillsLink = null
  let skillsLinkAsFile = false
  try {
    skillsLink = readlinkSync(skillsPath)
    // Windows의 junction은 절대 경로로 읽힌다. 다른 OS의 링크와 같은 모양으로 바꾼다.
    if (platform === 'win32' && isAbsolute(skillsLink)) skillsLink = relative(dirname(skillsPath), skillsLink).split(sep).join('/')
  } catch {
    // 링크가 아니거나 없다. Windows의 git은 링크 대신 대상 경로가 적힌 일반 파일로 받을 수 있다.
    if (platform === 'win32' && statSync(skillsPath, { throwIfNoEntry: false })?.isFile()) {
      skillsLinkAsFile = readFileSync(skillsPath, 'utf8').trim() === SKILLS_LINK
    }
  }
  return { docs, paths, scripts, skillsLink, skillsLinkAsFile, question }
}

/**
 * @param {{ docs: Map<string, string>, paths: Set<string>, scripts: Set<string>, skillsLink: string | null, skillsLinkAsFile?: boolean, question?: string }} input
 *   paths: 저장소의 파일과 폴더(폴더는 '/'로 끝난다). question: 훅이 이름을 묻는 문구(scripts/hooks/member.mjs)
 *   skillsLinkAsFile: Windows에서 git이 스킬 링크를 일반 파일로 받았는지
 */
export function checkDocs({ docs, paths, scripts, skillsLink, skillsLinkAsFile = false, question }) {
  const findings = []
  const add = (file, line, level, rule, message, fix, ref = REF) => findings.push({ file, line, level, rule, message, fix, ref })
  const has = (p) => paths.has(p) || paths.has(p.endsWith('/') ? p.slice(0, -1) : `${p}/`)
  const dirsUnder = (prefix) => {
    const names = new Set()
    for (const p of paths) {
      const name = p.startsWith(prefix) ? p.slice(prefix.length).split('/')[0] : ''
      if (name && paths.has(`${prefix}${name}/`)) names.add(name)
    }
    return [...names].sort()
  }
  const skills = new Set(dirsUnder('.agents/skills/'))
  const features = dirsUnder('src/features/')

  checkStructure({ docs, paths, skills, features, skillsLink, skillsLinkAsFile, question, add })

  const cache = new Map()
  const indexOf = (file) => {
    if (!cache.has(file)) cache.set(file, indexDoc(docs.get(file) ?? ''))
    return cache.get(file)
  }
  const adrs = new Set([...(docs.get('docs/ADR.md') ?? '').matchAll(/^#{2,4}\s+ADR-(\d{3})/gm)].map((m) => m[1]))
  const talks = negotiationNumbers(docs.get('docs/API.md') ?? '')
  const skillList = [...skills].join(', ')

  for (const [file, text] of docs) {
    const html = /\.html$/i.test(file)
    const level = (base) => (isPartDoc(file) ? 'warn' : base)
    const reported = new Set()
    const missingSkill = (n, name) => {
      if (skills.has(name) || reported.has(`${n}:${name}`)) return
      reported.add(`${n}:${name}`)
      add(file, n, level('error'), '스킬 이름', `${name} 스킬이 없어요 (.agents/skills/${name}/SKILL.md).`, `있는 스킬: ${skillList}`, 'docs/HARNESS.md 1절')
    }
    const checkSection = (target, num, n) => {
      if (!docs.has(target) || indexOf(target).numbers.has(num)) return
      add(file, n, level('error'), '절 번호', `${target} ${num}절이 없어요.`, '절 번호를 고쳐요')
    }
    let fence = false
    text.split(/\r?\n/).forEach((line, i) => {
      const n = i + 1
      if (/^\s*(?:```|~~~)/.test(line)) fence = !fence
      else if (!fence) {
        // 문서 속 경로
        for (const target of pathRefs(file, line, html)) {
          if (has(target) || isHistory(file) || isPlan(file) || NOT_IN_REPO.test(line)) continue
          add(file, n, level(target.startsWith('src/') ? 'warn' : 'error'), '문서 속 경로', `${target}: 저장소에 없어요.`, '경로를 고치거나, 지운 것이면 문서에서도 빼요')
        }
        // 스킬 이름: "<이름> 스킬", 스킬을 나열한 목록, CLAUDE.md의 /명령
        if (!isHistory(file)) {
          for (const m of line.matchAll(/(?<![\w./-])`?([a-z][a-z0-9]*(?:-[a-z0-9]+)*)`?\s스킬/g)) missingSkill(n, m[1])
          if (/스킬|skills/i.test(line)) {
            for (const run of line.matchAll(/`[a-z][a-z0-9-]*`(?:\s*,\s*`[a-z][a-z0-9-]*`)+/g)) {
              const names = [...run[0].matchAll(/`([^`]+)`/g)].map((m) => m[1])
              if (names.some((name) => skills.has(name))) names.forEach((name) => missingSkill(n, name))
            }
          }
          if (file === 'CLAUDE.md' && /스킬/.test(line)) {
            for (const m of line.matchAll(/`\/([a-z][a-z0-9-]*)(?:\s[^`]*)?`/g)) missingSkill(n, m[1])
          }
        }
        // 절 번호: "HARNESS.md 5절", "ARCHITECTURE.md 3-3", "FOUNDATION 2~7", 번호 있는 문서 안의 "N절"
        const own = Object.values(NUMBERED).includes(file) ? file : null
        let rest = line
        for (const m of line.matchAll(SECTION_REF)) {
          rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length)
          for (const num of m[2].split(/\s*[~·]\s*/)) checkSection(NUMBERED[m[1]], num, n)
        }
        if (own) for (const m of rest.matchAll(new RegExp(String.raw`(?<![\w.~·-])(${NUM})절`, 'g'))) checkSection(own, m[1], n)
        // 절 이름: AGENTS.md "작업 분담"처럼 따옴표로 적은 것. 기능 폴더 AGENTS.md를 가리키면(그 폴더·파트 …) 건너뛴다.
        if (!html) {
          for (const m of line.matchAll(NAMED_REF)) {
            const before = line.slice(0, m.index)
            const target = NAMED[m[1]]
            if (/[\w/]$/.test(before) || /(?:폴더|파트|기능|그|이|내)\s*$/.test(before) || !docs.has(target)) continue
            if (!indexOf(target).names.some((name) => name.includes(m[2]))) {
              add(file, n, level('error'), '절 이름', `${target}에 "${m[2]}" 절이 없어요.`, '절 이름을 고치거나 그 문서의 제목을 확인해요')
            }
          }
        }
      }
      // ADR 번호, 백엔드 협의 번호, npm 명령은 코드 블록 안에서도 본다.
      for (const m of line.matchAll(/ADR-(\d{3})/g)) {
        if (adrs.size && !adrs.has(m[1])) add(file, n, level('error'), 'ADR 번호', `ADR-${m[1]}이 docs/ADR.md에 없어요.`, null)
      }
      for (const m of line.matchAll(/협의(?:\s*필요)?\s*(\d+(?:\s*[·,]\s*\d+)*)/g)) {
        for (const num of m[1].split(/\s*[·,]\s*/)) {
          if (talks.size && !talks.has(num)) add(file, n, level('error'), '협의 번호', `협의 ${num}이 docs/API.md "백엔드 협의 필요"에 없어요.`, null)
        }
      }
      for (const m of line.matchAll(/npm run ([\w:-]+)/g)) {
        if (!scripts.has(m[1]) && !PLANNED_SCRIPTS.has(m[1])) add(file, n, level('error'), 'npm 명령', `package.json에 ${m[1]} 명령이 없어요.`, '추가될 명령이면 docs.mjs PLANNED_SCRIPTS에', 'AGENTS.md 명령어')
      }
    })
  }
  return sortFindings(findings)
}

function checkStructure({ docs, paths, skills, features, skillsLink, skillsLinkAsFile, question, add }) {
  for (const file of REQUIRED_FILES) {
    if (!paths.has(file)) add(file, 1, 'error', '하네스 구성', '하네스 필수 문서가 없어요.', '지운 것이면 docs.mjs REQUIRED_FILES와 AGENTS.md 문서 지도에서도 빼요', 'docs/HARNESS.md 1절')
  }
  const agents = docs.get('AGENTS.md')
  // 훅이 없는 도구는 AGENTS.md "시작할 때"를 읽고 같은 문구로 묻는다.
  if (agents != null && question && !agents.includes(question)) {
    add('AGENTS.md', 1, 'error', '하네스 구성', '"시작할 때"의 이름 질문이 훅 문구와 달라요.', `scripts/hooks/member.mjs의 question과 같게: ${question}`, 'docs/HARNESS.md 6절')
  }
  const lines = agents ? agents.split('\n').length - (agents.endsWith('\n') ? 1 : 0) : 0
  if (lines > AGENTS_MAX_LINES) {
    add('AGENTS.md', AGENTS_MAX_LINES + 1, 'error', '하네스 구성', `AGENTS.md가 ${lines}줄이에요. ${AGENTS_MAX_LINES}줄 이하로 둬요.`, '특정 작업에만 필요한 내용은 docs/로 옮기고 문서 지도에 연결', 'docs/HARNESS.md 1절 원칙 3')
  }
  if (skillsLinkAsFile) {
    // 저장소의 링크는 맞고 이 PC에서만 풀리지 않은 상태라 검사를 막지 않는다. 링크 자체는 Linux CI가 확인한다.
    add('.claude/skills', 1, 'warn', '하네스 구성', '이 PC에서는 링크가 일반 파일이라 Claude Code가 팀 스킬을 읽지 못해요.', '개발자 모드를 켜고 링크를 다시 받아요', 'docs/HARNESS.md 2절')
  } else if (skillsLink !== SKILLS_LINK) {
    add('.claude/skills', 1, 'error', '하네스 구성', `.claude/skills는 ${SKILLS_LINK}를 가리키는 링크여야 해요.`, 'Windows는 docs/HARNESS.md 2절의 링크 안내', 'docs/HARNESS.md 2절')
  }
  for (const name of skills) {
    const file = `.agents/skills/${name}/SKILL.md`
    const text = docs.get(file)
    if (text == null) {
      add(file, 1, 'error', '하네스 구성', '스킬 폴더에 SKILL.md가 없어요.', null, 'docs/HARNESS.md 3절')
      continue
    }
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? ''
    if (!head.split(/\r?\n/).includes(`name: ${name}`)) add(file, 1, 'error', '하네스 구성', `맨 위 name이 폴더 이름(${name})과 같아야 해요.`, null, 'docs/HARNESS.md 3절')
    if (!/^description: \S/m.test(head)) add(file, 1, 'error', '하네스 구성', '맨 위 description이 없어요.', '언제 쓰는 스킬인지 한 줄로', 'docs/HARNESS.md 3절')
  }
  for (const name of features) {
    const agentsFile = `src/features/${name}/AGENTS.md`
    const claudeFile = `src/features/${name}/CLAUDE.md`
    const doc = docs.get(agentsFile)
    if (doc == null) add(agentsFile, 1, 'error', '하네스 구성', '기능 폴더 안내(AGENTS.md)가 없어요.', '고칠 수 있는 파일, 상태, 쓰는 API, 주의할 점', 'docs/ARCHITECTURE.md 2절')
    else {
      for (const label of FEATURE_ROWS) {
        if (!new RegExp(`^\\|\\s*${label}\\s*\\|`, 'm').test(doc)) add(agentsFile, 1, 'error', '하네스 구성', `표에 "${label}" 항목이 없어요.`, '훅과 일관성 검사가 이 항목을 읽어요', 'docs/ARCHITECTURE.md 2절')
      }
    }
    if (!(docs.get(claudeFile) ?? '').split(/\r?\n/).includes('@AGENTS.md')) {
      add(claudeFile, 1, 'error', '하네스 구성', 'CLAUDE.md는 @AGENTS.md 한 줄이어야 해요.', 'Claude Code가 기능 안내를 불러오는 연결', 'docs/HARNESS.md 2절')
    }
  }
}

/** 한 줄에서 저장소 경로로 보이는 것: 백틱(html은 <code>)과 링크 */
function pathRefs(file, line, html) {
  const out = []
  const code = html ? /<code>([^<]+)<\/code>/g : /`([^`]+)`/g
  const link = html ? /\bhref="([^"]+)"/g : /\]\(([^)\s]+)\)/g
  for (const m of line.matchAll(code)) {
    let t = m[1].trim().replace(/:\d+(?:-\d+)?$/, '')
    if (t.startsWith('/')) {
      t = t.slice(1)
      if (!ROOTS.test(t) && !/^[\w.-]+\.md$/.test(t)) continue
    } else if (!ROOTS.test(t)) continue
    if (!NOT_PATH.test(t)) out.push(t)
  }
  for (const m of line.matchAll(link)) {
    const raw = m[1]
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(raw) || /[<>{}$\s]/.test(raw)) continue
    const t = raw.replace(/[#?].*$/, '')
    if (!t) continue
    const resolved = posix.normalize(posix.join(posix.dirname(file), decodeURI(t)))
    if (!resolved.startsWith('..')) out.push(resolved)
  }
  return out
}

/** 문서의 절 번호(## 5. …)와 절 이름(제목, 굵은 글씨, 표의 첫 칸) */
function indexDoc(text) {
  const numbers = new Set([...text.matchAll(new RegExp(String.raw`^#{1,6}\s+(${NUM})\.`, 'gm'))].map((m) => m[1]))
  const names = []
  for (const line of text.split(/\r?\n/)) {
    const heading = /^#{1,6}\s+(.*)$/.exec(line)
    if (heading) names.push(heading[1])
    for (const m of line.matchAll(/\*\*([^*]+)\*\*/g)) names.push(m[1])
    const cell = /^\|\s*([^|]+?)\s*\|/.exec(line)
    if (cell) names.push(cell[1])
  }
  return { numbers, names }
}

/** docs/API.md "백엔드 협의 필요" 표의 번호 */
function negotiationNumbers(api) {
  const start = api.search(/^##\s+백엔드 협의 필요/m)
  if (start < 0) return new Set()
  const section = api.slice(start).split(/\n(?=##\s)/)[0]
  return new Set([...section.matchAll(/^\|\s*(\d+)\s*\|/gm)].map((m) => m[1]))
}
