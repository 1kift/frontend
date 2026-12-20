// 팀 컨텍스트 지도: 지금 저장소에 무엇이 있는지를 코드에서 뽑아 짧게 보여 준다.
// 다른 파트가 이미 만든 것(공용 코드, 공개 API, 화면 기준)을 알아야 새 화면이 그것과 어우러진다.
// 세션 시작 훅과 `npm run consistency:context`에서 같은 지도를 쓴다.
import { matchBracket, objectEntries, parseExports, stringLiterals } from './parse.mjs'
import { collectDesignInstances, editableFiles, readFile } from './rules.mjs'

const MAX_LIST = 12

export function buildContext(project, { findings = [], part = null, branch = null } = {}) {
  const infos = new Map()
  for (const [file, source] of project.files) if (/\.(vue|js)$/.test(file)) infos.set(file, readFile(file, source))
  const out = []
  out.push('[Kift 팀 컨텍스트] 코드에서 자동으로 뽑은 현재 상태 (npm run consistency:context). 규칙의 원본은 AGENTS.md다.')
  out.push('다른 파트와 화면·코드를 맞추려면 아래에 이미 있는 것을 먼저 쓰고, 없는 공용 코드는 feature 안에 만들지 않는다.')
  out.push('')

  if (branch) {
    if (part === 'shared') out.push(`브랜치 ${branch}: 이름을 입력한 팀원은 일반 공용 파일만, harness 역할은 하네스 파일만, all 역할(전체 점검)은 모든 파일을 편집한다.`)
    else if (part) out.push(`브랜치 ${branch}: ${part} 파트. 담당자 확인 후 편집 가능: ${editableFiles(part, project).join(', ')} (등록 파일은 내 줄만)`)
    else out.push(`브랜치 ${branch}: 편집 전 이름과 담당 파트를 확인하고 작업 브랜치를 정한다 (AGENTS.md "시작할 때").`)
    out.push('')
  }

  out.push('## 공용 코드 (새로 만들지 말고 가져다 쓴다)')
  const ui = [...project.sharedUi]
  out.push(`- shared/ui: ${ui.length ? ui.map((n) => componentSignature(infos.get(`src/shared/ui/${n}.vue`), n)).join(' · ') : '아직 없음 (docs/FOUNDATION.md 6). 버튼·오류 안내·스피너는 아래 "같은 모양"을 보고 맞춘다'}`)
  for (const dir of ['src/shared/lib', 'src/shared/api', 'src/shared/config']) {
    for (const [file, info] of infos) {
      if (!file.startsWith(`${dir}/`) || info.isTest) continue
      const names = info.exports.map((e) => e.name)
      if (names.length) out.push(`- ${file.slice(4)}: ${names.join(', ')}`)
    }
  }
  out.push('')

  out.push('## 파트별 공개 API (다른 파트는 @/features/<파트>로만 import)')
  const empty = []
  for (const f of project.features) {
    const index = infos.get(`src/features/${f}/index.js`)
    const exports = index ? parseExports(index.scriptCode) : []
    if (!exports.length) {
      empty.push(f)
      continue
    }
    const items = exports.map((e) => {
      if (!e.from?.endsWith('.vue')) return e.name
      const file = `src/features/${f}/${e.from.replace(/^\.\//, '')}`
      return componentSignature(infos.get(file), e.name)
    })
    const status = project.featureDocs.get(f)?.status
    out.push(`- ${f}${status ? ` (상태: ${clip(status, 70)})` : ''}: ${items.join(', ')}`)
  }
  if (empty.length) out.push(`- ${empty.join(', ')}: 아직 공개한 것 없음`)
  out.push('')

  if (project.routes.length) {
    out.push('## 화면 (경로 → 페이지 · 파트 · 조합한 파트)')
    for (const r of project.routes) {
      const file = `src/pages/${r.page}.vue`
      const info = infos.get(file)
      const owner = [...project.featureDocs].find(([, d]) => d.pages.includes(file))?.[0]
      const uses = info ? [...new Set(info.imports.map((i) => /^@\/features\/([^/]+)/.exec(i.spec)?.[1]).filter(Boolean))] : []
      const placeholder = info && !info.elements.some((e) => e.classes.length) ? ' · 자리표시자' : ''
      out.push(`- ${r.path}${r.dev ? ' (개발용)' : ''} → ${r.page}${owner ? ` · ${owner}` : ''}${uses.length ? ` · ${uses.join(', ')}` : ''}${placeholder}`)
    }
    out.push('')
  }

  out.push('## 화면 기준 (DESIGN.md에서. feature에서 직접 그릴 때도 이 클래스와 같게)')
  for (const c of project.designComponents.values()) {
    const k = c.classes ?? {}
    const parts = [k.bg, k.text, k.font && `font-${k.font} text-${k.font}`, k.rounded, k.height].filter(Boolean)
    if (parts.length) out.push(`- ${c.name}: ${parts.join(' ')}`)
  }
  out.push('- 페이지 맨 바깥: <main class="mx-auto w-full max-w-page px-margin md:px-margin-desktop ...">, h1 하나, button-primary는 화면마다 하나')
  out.push(`- 글자: font-<이름> text-<이름> 짝 (${[...project.tokens.typography].join(', ')})`)
  out.push(`- 간격: ${[...project.tokens.spacing.keys()].join(', ')} (p-4 같은 숫자 간격은 쓰지 않음)`)
  out.push('- 문구: ~요 존댓말, 1,000원 · 3개 · 12:00 오픈 · 0:42 (shared/lib/format)')
  out.push('')

  const same = sameLooks(collectDesignInstances(infos, project))
  if (same.length) {
    out.push('## 같은 모양을 여러 곳에서 그리는 중 (shared/ui 후보, 새로 그릴 때 이것과 맞춘다)')
    out.push(...same)
    out.push('')
  }

  const errors = findings.filter((f) => f.level === 'error').length
  const warns = findings.length - errors
  out.push(`일관성 검사: 오류 ${errors}, 경고 ${warns}. 자세히는 npm run consistency`)
  return out.join('\n')
}

function componentSignature(info, name) {
  if (!info) return name
  const code = info.scriptCode
  const props = /\bdefineProps\s*\(\s*\{/.exec(code)
  const names = props ? objectEntries(code, props.index + props[0].length - 1).map((e) => e.key) : []
  const em = /\bdefineEmits\s*\(\s*\[/.exec(code)
  const open = em ? em.index + em[0].length - 1 : -1
  const emits = em ? stringLiterals(code, open, matchBracket(code, open)).map((s) => s.value) : []
  return `${name}(${names.join(', ')}${emits.length ? ` → ${emits.join(', ')}` : ''})`
}

function sameLooks(instances) {
  const groups = new Map()
  for (const i of instances) {
    if (!i.sharedUi) continue
    const sizes = i.cls.all.filter((t) => /^size-/.test(t))
    const shape = [...i.cls.heights, ...sizes, ...i.cls.rounded, ...i.cls.fonts.map((f) => `font-${f}`)].join(' ') || '-'
    const key = `${i.component} (shared/ui ${i.sharedUi} 후보)`
    const g = groups.get(key) ?? new Map()
    g.set(shape, [...(g.get(shape) ?? []), `${i.info.file.split('/').pop()}:${i.info.line(i.el.index)}`])
    groups.set(key, g)
  }
  const out = []
  for (const [label, shapes] of groups) {
    const total = [...shapes.values()].reduce((n, l) => n + l.length, 0)
    if (total < 2) continue
    const detail = [...shapes].map(([shape, where]) => `${shape} (${where.slice(0, MAX_LIST).join(', ')})`).join(' / ')
    out.push(`- ${label} ${total}곳${shapes.size > 1 ? ', 모양이 서로 다름' : ''}: ${detail}`)
  }
  return out
}

const clip = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s)
