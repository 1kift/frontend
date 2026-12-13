// 일관성 규칙. 파트마다 따로 만든 화면과 코드가 같은 기준(AGENTS.md, docs/ARCHITECTURE.md, DESIGN.md)에 맞는지 본다.
//   error: 문서에 정해진 규칙을 확실히 어긴 것. CI가 실패한다.
//   warn : 화면끼리 어긋나거나 어긋날 가능성이 큰 것. CI는 통과하고, 편집 훅이 그 자리에서 알려 준다.
// 같은 규칙을 ESLint(docs/FOUNDATION.md 2)가 맡게 되면 여기서 지운다 (docs/HARNESS.md 3절 "정리").
import {
  attr,
  blankJsComments,
  classTokens,
  hasAttr,
  hasHangul,
  lineIndex,
  looksLikeClassList,
  matchBracket,
  objectEntries,
  parseExports,
  parseImports,
  parseTemplate,
  splitSfc,
  splitVariant,
  stringLiterals,
} from './parse.mjs'

const REF = {
  boundary: 'docs/ARCHITECTURE.md 1절',
  template: 'docs/ARCHITECTURE.md 2절',
  layers: 'docs/ARCHITECTURE.md 2절 레이어별 역할',
  contract: 'docs/ARCHITECTURE.md 3-3',
  publicApi: 'docs/ARCHITECTURE.md 3-4',
  queryKey: 'docs/ARCHITECTURE.md 4절',
  critical: 'AGENTS.md CRITICAL',
  tokens: 'AGENTS.md CRITICAL, DESIGN.md',
  typography: 'docs/FOUNDATION.md 3, DESIGN.md Typography',
  voice: 'DESIGN.md Voice & Content Strategy',
  components: 'DESIGN.md components',
  layout: 'DESIGN.md Kift: 페이지 폭',
  dos: "DESIGN.md Do's and Don'ts",
  sharedUi: 'AGENTS.md 폴더 구조, docs/FOUNDATION.md 6',
  featureDoc: 'AGENTS.md 작업 방식 6, docs/HARNESS.md 1절',
  part: 'AGENTS.md CRITICAL, docs/HARNESS.md 5절',
}

export const REGISTRATION_FILES = new Set(['src/app/router/routes.js', 'src/app/router/dev-routes.js', 'src/mocks/handlers/index.js'])
const BUTTON_TAGS = new Set(['button', 'a', 'RouterLink', 'router-link'])
const PAGE_CONTAINER = ['mx-auto', 'max-w-page', 'px-margin', 'md:px-margin-desktop']
const SHARED_UI_OF = (component) =>
  component.startsWith('button') ? 'Button' : component === 'badge' ? 'Badge' : component === 'alert-error' ? 'ErrorNotice' : null

const PROP_SYNONYMS = {
  isLoading: 'loading', pending: 'loading', isPending: 'loading', busy: 'loading', isBusy: 'loading', submitting: 'loading',
  isDisabled: 'disabled',
  error: 'errorMessage', errorMsg: 'errorMessage', errMsg: 'errorMessage', errorText: 'errorMessage', errMessage: 'errorMessage',
  currentTime: 'now', serverTime: 'now', serverNow: 'now', nowMs: 'now', currentNow: 'now',
}
const EMIT_SYNONYMS = {
  click: 'submit 또는 select', clicked: 'submit', onClick: 'submit', onSubmit: 'submit', submitted: 'submit',
  selected: 'select', onSelect: 'select', change: 'update:modelValue', input: 'update:modelValue',
  closed: 'close', dismiss: 'close', onClose: 'close', retried: 'retry', reload: 'retry', refetch: 'retry', onRetry: 'retry',
}
const PALETTE = /^(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|mauve|olive|mist|taupe)-(50|[1-9]00|950)$|^(white|black)$/
const COLOR_UTIL = /^(bg|text|border(?:-[xytrblse])?|ring|ring-offset|outline|fill|stroke|from|via|to|divide|placeholder|decoration|caret|accent|shadow)-(.+)$/
const TOKEN_LIKE_COLOR = /^(surface|on-|primary|secondary|tertiary|error|outline|inverse|background)/
const TYPO_LIKE = /^(display|headline|body|label|title)-/
const TEXT_UTIL = /^text-(left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|transparent|current|inherit)$/
const SPACING_UTIL = /^-?(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)-(\d+(?:\.\d+)?)$/

/** 저장소 전체를 읽고, scope(파일 경로 Set)에 든 파일의 문제만 돌려준다. scope가 없으면 전부. */
export function analyze(project, { scope = null } = {}) {
  const inScope = (file) => !scope || scope.has(file)
  const findings = []
  const add = (file, index, level, rule, message, fix, ref, info) =>
    findings.push({ file, line: info ? info.line(index) : index, level, rule, message, fix, ref })
  const infos = new Map()
  for (const [file, source] of project.files) {
    if (/\.(vue|js)$/.test(file)) infos.set(file, readFile(file, source))
  }
  for (const info of infos.values()) {
    if (!inScope(info.file) || info.isTest) continue
    const fileAdd = (index, level, rule, message, fix, ref) => add(info.file, index, level, rule, message, fix, ref, info)
    checkPlacement(info, project, fileAdd)
    checkImports(info, project, fileAdd)
    checkCritical(info, fileAdd)
    if (info.isVue) {
      checkContract(info, fileAdd)
      checkClasses(info, project, fileAdd)
      checkA11y(info, fileAdd)
    }
    checkCopy(info, fileAdd)
    checkFeatureApi(info, fileAdd)
  }
  const harmony = collectDesignInstances(infos, project)
  reportDesignHarmony(harmony, project, inScope, add)
  checkPages(infos, project, harmony, inScope, add)
  checkFeatureDocs(infos, project, inScope, add)
  return sortFindings(dedupe(findings))
}

/** 같은 파일의 같은 문제는 첫 줄에 한 번만 (몇 곳인지 붙여서) */
function dedupe(findings) {
  const seen = new Map()
  for (const f of findings) {
    const key = `${f.file}\0${f.rule}\0${f.message}`
    const first = seen.get(key)
    if (!first) seen.set(key, { ...f, count: 1 })
    else {
      first.count++
      first.line = Math.min(first.line, f.line)
    }
  }
  return [...seen.values()].map(({ count, ...f }) => (count > 1 ? { ...f, message: `${f.message} (이 파일 ${count}곳)` } : f))
}

export function sortFindings(findings) {
  const rank = { error: 0, warn: 1 }
  return findings.sort((a, b) => rank[a.level] - rank[b.level] || a.file.localeCompare(b.file) || a.line - b.line)
}

export function readFile(file, source) {
  const isVue = file.endsWith('.vue')
  const sfc = isVue ? splitSfc(source) : null
  const code = isVue ? sfc.code : blankJsComments(source)
  let scriptCode = code
  if (isVue && sfc.template) {
    const { start, end } = sfc.template
    scriptCode = code.slice(0, start) + code.slice(start, end).replace(/[^\n]/g, ' ') + code.slice(end)
  }
  const tpl = isVue && sfc.template ? parseTemplate(code, sfc.template.start, sfc.template.end) : { elements: [], texts: [] }
  const m = /^src\/([^/]+)\/(.*)$/.exec(file) ?? []
  const layer = m[1] ?? null
  const feature = layer === 'features' ? m[2].split('/')[0] : null
  const info = {
    file,
    source,
    code,
    scriptCode,
    isVue,
    isTest: /\.test\.js$/.test(file),
    line: lineIndex(source),
    layer,
    feature,
    inFeature: feature ? m[2].slice(feature.length + 1) : null,
    imports: parseImports(scriptCode),
    exports: parseExports(scriptCode),
    elements: tpl.elements,
    texts: tpl.texts,
    strings: stringLiterals(scriptCode),
  }
  info.classConsts = new Map()
  for (const c of scriptCode.matchAll(/\bconst\s+([\w$]+)\s*=\s*(['"`])/g)) {
    const open = c.index + c[0].length - 1
    const lit = info.strings.find((s) => s.index === open)
    if (lit && looksLikeClassList(lit.value)) info.classConsts.set(c[1], { value: lit.value, index: open })
  }
  for (const el of info.elements) el.classes = elementClasses(el, info)
  return info
}

/** 요소의 클래스: class, :class 안의 문자열, :class가 가리키는 script 상수 */
function elementClasses(el, info) {
  const out = []
  for (const a of el.attrs) {
    if (a.value == null) continue
    if (a.name === 'class') out.push(...classTokens(a.value))
    else if (a.name === ':class' || a.name === 'v-bind:class') {
      for (const s of stringLiterals(a.value)) out.push(...classTokens(s.value))
      for (const [name, c] of info.classConsts) if (new RegExp(`(?<![\\w$.])${name}(?![\\w$])`).test(a.value)) out.push(...classTokens(c.value))
    }
  }
  return out
}

const pascal = (s) => s.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())

function checkPlacement(info, project, add) {
  const { file } = info
  if (info.feature) {
    const f = info.feature
    const F = pascal(f)
    const rest = info.inFeature
    const ok = [
      /^index\.js$/,
      new RegExp(`^api/${f}\\.(schema|api|queries)(\\.test)?\\.js$`),
      new RegExp(`^model/${f}\\.[a-z][\\w]*(\\.test)?\\.js$`),
      /^composables\/use[A-Z]\w*(\.test)?\.js$/,
      new RegExp(`^components/${F}[A-Z]\\w*(\\.vue|\\.test\\.js)$`),
    ].some((re) => re.test(rest))
    if (!ok) {
      add(0, 'error', '파일 템플릿', `${rest}는 feature 템플릿에 없는 위치·이름이에요.`,
        `api/${f}.schema.js, model/${f}.model.js, composables/use<Name>.js, components/${F}<Name>.vue 중 하나로`, REF.template)
    }
  }
  if (info.layer === 'pages' && !/^src\/pages\/[A-Z]\w*Page(\.vue|\.test\.js)$/.test(file)) {
    add(0, 'error', '파일 템플릿', '페이지 파일 이름은 <Name>Page.vue예요.', null, REF.template)
  }
}

/** import 경로를 src 기준 경로로. 패키지면 null */
function resolveSpec(spec, from) {
  if (spec.startsWith('@/')) return `src/${spec.slice(2)}`
  if (!spec.startsWith('.')) return null
  const parts = from.split('/').slice(0, -1)
  for (const p of spec.split('/')) {
    if (p === '..') parts.pop()
    else if (p !== '.') parts.push(p)
  }
  return parts.join('/')
}

function checkImports(info, project, add) {
  const { file, layer, feature } = info
  for (const imp of info.imports) {
    const target = resolveSpec(imp.spec, file)
    if (target === null) {
      if (imp.spec.startsWith('@portone/') && feature !== 'payment') {
        add(imp.index, 'error', 'SDK 위치', 'PortOne SDK는 features/payment 안에서만 import해요.', '결제창은 @/features/payment의 공개 API로', 'docs/ARCHITECTURE.md 7절')
      }
      if (imp.spec === '@stomp/stompjs' && feature !== 'chat') {
        add(imp.index, 'error', 'SDK 위치', '@stomp/stompjs는 features/chat 안에서만 import해요.', null, 'docs/ARCHITECTURE.md 8절')
      }
      if (info.inFeature?.startsWith('components/') && ['@tanstack/vue-query', 'pinia'].includes(imp.spec)) {
        add(imp.index, 'error', '표시 컴포넌트', `표시 컴포넌트에서 ${imp.spec}를 쓰지 않아요.`, 'composable이나 페이지에서 가져와 props로 넘기기', REF.layers)
      }
      continue
    }
    const t = /^src\/([^/]+)\/?(.*)$/.exec(target)
    if (!t) continue
    const tLayer = t[1]
    const order = { app: 0, pages: 1, features: 2, shared: 3 }
    if (layer in order && tLayer in order && order[tLayer] < order[layer]) {
      add(imp.index, 'error', '의존 방향', `${layer}에서 ${tLayer}를 import했어요. 방향은 app → pages → features → shared 하나뿐이에요.`, null, REF.boundary)
      continue
    }
    if (layer === 'shared' && tLayer === 'mocks') {
      add(imp.index, 'error', '의존 방향', 'shared는 mocks를 import하지 않아요.', null, REF.boundary)
    }
    if (tLayer === 'features') {
      const [tFeature, ...restParts] = t[2].split('/')
      const rest = restParts.join('/')
      const isIndex = rest === '' || rest === 'index' || rest === 'index.js'
      if (tFeature !== feature && !isIndex) {
        add(imp.index, 'error', 'feature 공개 API', `${tFeature}의 내부 파일(${rest})을 직접 import했어요.`, `@/features/${tFeature}에서 가져오기 (필요하면 ${tFeature} 담당자에게 export 요청)`, REF.publicApi)
      }
      if (tFeature === feature && info.inFeature?.startsWith('components/') && /\.(api|queries)(\.js)?$/.test(rest)) {
        add(imp.index, 'error', '표시 컴포넌트', '표시 컴포넌트에서 api·queries를 import하지 않아요.', 'composable이나 페이지에서 불러 props로 넘기기', REF.layers)
      }
    }
  }
}

function checkCritical(info, add) {
  const { file, code } = info
  if (file !== 'src/shared/lib/server-time.js') {
    for (const m of code.matchAll(/\bDate\.now\s*\(|\bnew\s+Date\s*\(\s*\)/g)) {
      add(m.index, 'error', '서버 시각', `${m[0].startsWith('Date') ? 'Date.now()' : 'new Date()'} 대신 서버 기준 시각을 써요.`, 'serverNow()·useServerNow() (@/shared/lib/server-time), 순수 함수는 now 인자로', REF.critical)
    }
  }
  if (!file.startsWith('src/shared/api/') && info.layer !== 'mocks') {
    for (const m of code.matchAll(/(?<![\w$.])fetch\s*\(|\b(?:window|globalThis|self)\.fetch\s*\(/g)) {
      add(m.index, 'error', 'fetch 위치', 'fetch를 직접 부르지 않아요.', 'features/<파트>/api/에서 @/shared/api/http의 request로', REF.critical)
    }
  }
  if (file !== 'src/shared/config/env.js') {
    for (const m of code.matchAll(/import\.meta\.env(?:\.(\w+))?/g)) {
      if (file === 'src/app/main.js' && m[1] === 'DEV') continue
      add(m.index, 'error', 'env 위치', 'import.meta.env는 src/shared/config/env.js에서만 읽어요.', 'getEnv() (@/shared/config/env)', REF.critical)
    }
  }
  for (const el of info.elements) {
    if (hasAttr(el, 'v-html')) add(el.index, 'error', 'v-html', 'v-html을 쓰지 않아요 (XSS).', '{{ }}로 글자만', 'docs/FOUNDATION.md 2')
  }
}

function checkContract(info, add) {
  const code = info.scriptCode
  const pm = /\bdefineProps\s*\(\s*/.exec(code)
  if (pm) {
    const k = pm.index + pm[0].length
    if (code[k] === '[') {
      add(pm.index, 'error', 'props 계약', 'props를 배열로 선언했어요.', '객체 문법으로 모든 prop에 type과 required(또는 default)', REF.contract)
    } else if (code[k] === '{') {
      for (const e of objectEntries(code, k)) {
        const valueStart = code.indexOf(e.value[0] ?? '', code.indexOf(':', e.index) + 1)
        if (e.value.startsWith('{')) {
          const keys = objectEntries(code, valueStart).map((x) => x.key)
          if (!keys.includes('type')) add(e.index, 'error', 'props 계약', `prop ${e.key}에 type이 없어요.`, null, REF.contract)
          if (!keys.includes('required') && !keys.includes('default')) {
            add(e.index, 'error', 'props 계약', `prop ${e.key}에 required나 default가 없어요.`, null, REF.contract)
          }
        } else {
          add(e.index, 'error', 'props 계약', `prop ${e.key}를 타입만으로 선언했어요.`, `${e.key}: { type: ..., required: true } 처럼`, REF.contract)
        }
        if (PROP_SYNONYMS[e.key]) {
          add(e.index, 'warn', '공통 이름', `prop ${e.key}는 팀 공통 이름 ${PROP_SYNONYMS[e.key]}로 써요.`, null, REF.contract)
        }
      }
    }
  }
  const em = /(?:(?:const|let)\s+([\w$]+)\s*=\s*)?\bdefineEmits\s*\(\s*/.exec(code)
  const declared = new Set()
  if (em) {
    const k = em.index + em[0].length
    if (code[k] === '[') {
      const close = matchBracket(code, k)
      for (const s of stringLiterals(code, k, close)) declared.add(s.value)
    } else if (code[k] === '{') {
      for (const e of objectEntries(code, k)) declared.add(e.key)
    }
    for (const name of declared) {
      if (name.includes('-') && !name.startsWith('update:')) {
        add(em.index, 'warn', '공통 이름', `emit 이름 ${name}은 camelCase 동사로 써요.`, null, REF.contract)
      } else if (EMIT_SYNONYMS[name]) {
        add(em.index, 'warn', '공통 이름', `emit ${name}은 팀 공통 이름 ${EMIT_SYNONYMS[name]}로 써요.`, null, REF.contract)
      }
    }
  }
  const used = []
  if (em?.[1]) for (const m of info.code.matchAll(new RegExp(`(?<![\\w$.])${em[1]}\\(\\s*['"\`]([^'"\`]+)`, 'g'))) used.push(m)
  for (const m of info.code.matchAll(/\$emit\(\s*['"`]([^'"`]+)/g)) used.push(m)
  for (const m of used) {
    if (!declared.has(m[1])) {
      add(m.index, 'error', 'emits 계약', `emit '${m[1]}'를 defineEmits에 적지 않았어요.`, `defineEmits([..., '${m[1]}'])`, REF.contract)
    }
  }
}

/** 클래스 하나의 문제. 없으면 null */
export function classProblem(body, tokens) {
  const [base] = body.split('/')
  const sp = SPACING_UTIL.exec(base)
  if (sp && sp[2] !== '0') {
    const px = Number(sp[2]) * 4
    const same = [...tokens.spacing].filter(([, v]) => v === px).map(([n]) => n).sort((a, b) => b.startsWith('space-') - a.startsWith('space-'))[0]
    return { level: 'error', message: `${body}는 간격 토큰이 아니에요.`, fix: same ? `${sp[1]}-${same}` : 'space-xs·sm·md·lg·xl, gutter, margin 중에서' }
  }
  const color = COLOR_UTIL.exec(base)
  if (color) {
    const v = color[2]
    if (PALETTE.test(v)) {
      return { level: 'error', message: `${body}는 Tailwind 기본 색이라 만들어지지 않아요 (기본 색은 꺼져 있어요).`, fix: 'DESIGN.md "Kift: 코드에서 쓰는 색 이름"의 토큰' }
    }
    if (TOKEN_LIKE_COLOR.test(v) && !tokens.colors.has(v) && !(color[1] === 'shadow' && tokens.shadows.has(v))) {
      return { level: 'error', message: `${body}의 색 ${v}는 DESIGN.md에 없어요.`, fix: '토큰 이름 확인 (src/styles/tokens.css)' }
    }
  }
  if (/^text-(xs|sm|base|lg|[2-9]?xl)$/.test(base)) {
    return { level: 'error', message: `${body}는 Tailwind 기본 글자 크기라 만들어지지 않아요.`, fix: 'font-<이름> text-<이름> (예: font-body-md text-body-md)' }
  }
  const textName = /^(?:text|font)-(.+)$/.exec(base)?.[1]
  if (textName && TYPO_LIKE.test(textName) && !tokens.typography.has(textName)) {
    return { level: 'error', message: `${body}의 글자 토큰 ${textName}은 DESIGN.md에 없어요.`, fix: [...tokens.typography].join(', ') }
  }
  if (/^font-(sans|serif|mono)$/.test(base)) {
    return { level: 'error', message: `${body}는 DESIGN.md 글꼴이 아니에요.`, fix: 'font-<글자 토큰> text-<글자 토큰>' }
  }
  const rounded = /^rounded(?:-(?:t|r|b|l|s|e|tl|tr|br|bl|ss|se|es|ee))?(?:-([\w.]+))?$/.exec(base)
  if (rounded) {
    const size = rounded[1]
    if (size && !['none', 'full'].includes(size) && !tokens.radius.has(size)) {
      return { level: 'error', message: `${body}는 모서리 토큰이 아니에요.`, fix: 'rounded-sm, rounded(기본), rounded-md, rounded-lg, rounded-xl, rounded-full' }
    }
  }
  if (/^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/.test(base)) {
    return { level: 'warn', message: `${body}는 글자 토큰의 굵기를 덮어써요.`, fix: '굵기가 다른 글자 토큰(font-<이름> text-<이름>)으로' }
  }
  if (/^(leading|tracking)-/.test(base)) {
    return { level: 'warn', message: `${body}는 글자 토큰의 줄 간격·자간을 덮어써요.`, fix: '글자 토큰만' }
  }
  const shadow = /^(?:drop-)?shadow(?:-([\w-]+))?$/.exec(base)
  if (shadow && shadow[1] !== 'none' && !tokens.shadows.has(shadow[1] ?? '') && !(shadow[1] && (tokens.colors.has(shadow[1]) || /^(transparent|current|inherit)$/.test(shadow[1])))) {
    return { level: 'warn', message: `${body}는 DESIGN.md 그림자가 아니에요.`, fix: '카드는 surface-container 단계로, 버튼 빛은 shadow-glow-primary(-strong)' }
  }
  return null
}

function checkClasses(info, project, add) {
  const sources = []
  for (const el of info.elements) {
    for (const a of el.attrs) {
      if (a.value == null) continue
      if (a.name === 'class') sources.push({ tokens: classTokens(a.value), index: a.valueIndex })
      if (a.name === ':class' || a.name === 'v-bind:class') {
        for (const s of stringLiterals(a.value)) sources.push({ tokens: classTokens(s.value), index: a.valueIndex })
      }
    }
  }
  for (const c of info.classConsts.values()) sources.push({ tokens: classTokens(c.value), index: c.index })
  for (const s of sources) {
    for (const token of s.tokens) {
      const [, body] = splitVariant(token)
      const p = classProblem(body, project.tokens)
      if (p) add(s.index, p.level, '토큰 밖 클래스', p.message, p.fix, REF.tokens)
    }
  }
  // 글자 토큰은 font-<이름>과 text-<이름>을 같은 요소에 짝으로 (같은 variant끼리)
  for (const el of info.elements) {
    const fonts = new Set()
    const texts = new Set()
    for (const token of el.classes) {
      const [variant, body] = splitVariant(token)
      const f = /^font-(.+)$/.exec(body)?.[1]
      const t = /^text-(.+)$/.exec(body)?.[1]
      if (f && project.tokens.typography.has(f)) fonts.add(variant + f)
      if (t && project.tokens.typography.has(t)) texts.add(variant + t)
    }
    for (const f of fonts) if (!texts.has(f)) add(el.index, 'error', '글자 토큰', `font-${f}에 짝 text-${f}가 없어요 (크기·굵기가 빠져요).`, `font-${f} text-${f}`, REF.typography)
    for (const t of texts) if (!fonts.has(t)) add(el.index, 'error', '글자 토큰', `text-${t}에 짝 font-${t}가 없어요 (글꼴이 빠져요).`, `font-${t} text-${t}`, REF.typography)
  }
}

function checkA11y(info, add) {
  for (const el of info.elements) {
    if (attr(el, 'role')?.value === 'timer' && hasAttr(el, 'aria-live', ':aria-live')) {
      add(el.index, 'warn', '접근성', '카운트다운(role="timer")에 aria-live를 붙이지 않아요 (매초 읽혀요).', null, REF.dos)
    }
  }
}

const COPY_RULES = [
  { re: /[가-힣]니다(?![가-힣])|십시오|습니까/, rule: '문구', message: '합쇼체(~니다)를 썼어요. 화면 문구는 ~요로 써요.', fix: '예: 완료되었습니다 → 완료됐어요' },
  { re: /₩\s?[\d,]+/, rule: '문구', message: '₩ 표기를 썼어요.', fix: '1,000원 (formatKrw)' },
  { re: /\d{4,}\s?원/, rule: '문구', message: '금액에 쉼표가 없어요.', fix: '1,000원 (formatKrw)' },
  { re: /\d+\s?천\s?원/, rule: '문구', message: '1천원 표기를 썼어요.', fix: '1,000원 (formatKrw)' },
  { re: /\d+\s?EA\b/i, rule: '문구', message: 'EA 표기를 썼어요.', fix: '3개 (formatCount)' },
  { re: /\b00:\d{2}:\d{2}\b/, rule: '문구', message: '남은 시간을 00:00:00으로 썼어요.', fix: '0:42, 1:02:05 (formatRemaining)' },
  { re: /\d{1,3}(?:,\d{3})+\s?원/, rule: '금액 하드코딩', message: '금액을 글자로 박았어요. 금액은 서버 값이에요.', fix: '서버가 준 금액을 formatKrw()로' },
]
const TEMPLATE_ONLY_RULES = [
  { re: /\b(OPEN|HOURS?|MINS?|SECS?|DAYS?)\b/, rule: '문구', message: '영어 대문자 라벨을 썼어요.', fix: '오픈, 시간·분·초' },
]

function checkCopy(info, add) {
  if (info.layer === 'mocks') return
  const chunks = []
  for (const t of info.texts) chunks.push({ text: t.text, index: t.index, template: true })
  for (const el of info.elements) {
    for (const a of el.attrs) {
      if (['aria-label', 'placeholder', 'title', 'alt', 'label'].includes(a.name) && a.value) {
        chunks.push({ text: a.value, index: a.valueIndex, template: true })
      }
    }
  }
  for (const s of info.strings) if (hasHangul(s.value)) chunks.push({ text: s.value, index: s.index, template: false })
  for (const c of chunks) {
    for (const r of [...COPY_RULES, ...(c.template ? TEMPLATE_ONLY_RULES : [])]) {
      const m = r.re.exec(c.text)
      if (!m) continue
      const offset = c.template ? c.text.slice(0, m.index).length : 0
      add(c.index + offset, 'warn', r.rule, `${r.message} "${m[0].trim()}"`, r.fix, r.rule === '금액 하드코딩' ? REF.critical : REF.voice)
    }
  }
}

function checkFeatureApi(info, add) {
  const f = info.feature
  if (!f) return
  if (info.inFeature === 'index.js') {
    for (const e of info.exports) {
      if (e.from && /\.api(\.js)?$/.test(e.from)) {
        add(e.index, 'error', '공개 API', `${e.name}: *.api.js 함수는 공개하지 않아요.`, 'queries 훅이나 composable로 감싸 공개', REF.publicApi)
      } else if (e.from && /\.schema(\.js)?$/.test(e.from)) {
        add(e.index, 'warn', '공개 API', `${e.name}: schema에서 직접 공개했어요. 백엔드 원형이 나가지 않는지 확인해요.`, '상수는 model/에서', REF.publicApi)
      }
    }
  }
  if (info.inFeature === `api/${f}.queries.js`) {
    for (const m of info.scriptCode.matchAll(/\b(queryKey|mutationKey)\s*:\s*\[\s*(['"])([^'"]+)\2/g)) {
      if (m[3] !== f) add(m.index, 'warn', '쿼리 키', `${m[1]}의 첫 칸이 '${m[3]}'예요.`, `['${f}', '<종류>', ...파라미터]`, REF.queryKey)
    }
  }
}

// ── 화면 사이의 어우러짐: DESIGN.md components를 화면 코드에서 찾아 기준·서로와 비교한다

function ancestors(info, el) {
  const out = []
  let p = el.parent
  while (p !== -1) {
    out.push(info.elements[p])
    p = info.elements[p].parent
  }
  return out
}

const isConditional = (info, el) => [el, ...ancestors(info, el)].some((e) => hasAttr(e, 'v-if', 'v-else-if', 'v-else', 'v-show'))

/** 요소의 variant 없는 클래스에서 종류별 토큰을 꺼낸다 */
function baseClasses(el, tokens) {
  const base = el.classes.filter((t) => splitVariant(t)[0] === '').map((t) => t.replace(/^!/, ''))
  return {
    all: base,
    fonts: base.map((t) => /^font-(.+)$/.exec(t)?.[1]).filter((f) => f && tokens.typography.has(f)),
    rounded: base.filter((t) => /^rounded(-|$)/.test(t)),
    heights: base.filter((t) => /^h-/.test(t)),
    textColors: base.filter((t) => /^text-(.+)$/.test(t) && tokens.colors.has(t.slice(5))),
  }
}

export function collectDesignInstances(infos, project) {
  const byBg = new Map()
  for (const c of project.designComponents.values()) {
    if (!c.classes?.bg || c.name.endsWith('-disabled')) continue
    byBg.set(c.classes.bg, byBg.has(c.classes.bg) ? null : c) // 같은 배경을 쓰는 컴포넌트가 둘이면 구분할 수 없어 건너뛴다
  }
  const instances = []
  for (const info of infos.values()) {
    if (info.isTest || !info.isVue || info.file.startsWith('src/shared/ui/')) continue
    for (const el of info.elements) {
      const cls = baseClasses(el, project.tokens)
      if (cls.all.includes('animate-spin')) instances.push({ info, el, component: 'spinner', sharedUi: 'Spinner', cls })
      if (attr(el, 'aria-hidden')?.value === 'true') continue // 꾸밈 요소는 컴포넌트로 보지 않는다
      for (const token of cls.all) {
        const c = byBg.get(token)
        if (!c) continue
        if (c.name.startsWith('button') && !BUTTON_TAGS.has(el.tag)) continue
        instances.push({ info, el, component: c.name, spec: c, sharedUi: SHARED_UI_OF(c.name), cls })
      }
    }
  }
  return instances
}

/** 'A.vue, B.vue(3곳)'처럼 파일 이름과 개수 */
function fileList(instances) {
  const counts = new Map()
  for (const i of instances) {
    const name = i.info.file.split('/').pop()
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return [...counts].map(([name, n]) => (n > 1 ? `${name}(${n}곳)` : name)).join(', ')
}

function reportDesignHarmony(instances, project, inScope, add) {
  for (const i of instances) {
    if (!inScope(i.info.file) || !i.spec) continue
    const want = i.spec.classes
    const name = `components.${i.component}`
    if (want.font && i.cls.fonts.length && !i.cls.fonts.includes(want.font)) {
      add(i.info.file, i.el.index, 'warn', 'DESIGN 컴포넌트', `${name}의 글자는 ${want.font}인데 여기는 ${i.cls.fonts.join(', ')}예요.`, `font-${want.font} text-${want.font}`, REF.components, i.info)
    }
    if (want.rounded && !i.cls.rounded.includes(want.rounded)) {
      add(i.info.file, i.el.index, 'warn', 'DESIGN 컴포넌트', `${name}의 모서리는 ${want.rounded}인데 여기는 ${i.cls.rounded.join(', ') || '없음'}이에요.`, want.rounded, REF.components, i.info)
    }
    if (want.height && i.cls.heights.length && !i.cls.heights.includes(want.height)) {
      add(i.info.file, i.el.index, 'warn', 'DESIGN 컴포넌트', `${name}의 높이는 ${want.height}인데 여기는 ${i.cls.heights.join(', ')}예요.`, want.height, REF.components, i.info)
    }
    if (want.font && want.text && i.cls.textColors.length && !i.cls.textColors.includes(want.text)) {
      add(i.info.file, i.el.index, 'warn', 'DESIGN 컴포넌트', `${name}의 글자색은 ${want.text}인데 여기는 ${i.cls.textColors.join(', ')}예요.`, want.text, REF.components, i.info)
    }
  }
  // 같은 컴포넌트를 곳마다 다른 모양(높이·모서리)으로 그렸는가
  const groups = new Map()
  for (const i of instances) {
    if (!i.spec) continue
    const shape = [...i.cls.heights, ...i.cls.rounded].sort().join(' ') || '(높이·모서리 없음)'
    const g = groups.get(i.component) ?? new Map()
    g.set(shape, [...(g.get(shape) ?? []), i])
    groups.set(i.component, g)
  }
  for (const [component, shapes] of groups) {
    if (shapes.size < 2) continue
    // 많이 쓴 모양부터 (같으면 이름 순): 어느 쪽이 다수인지 바로 보이게
    const ordered = [...shapes].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b))
    const summary = ordered.map(([shape, list]) => `${shape}: ${fileList(list)}`).join(' / ')
    const reported = new Set()
    for (const list of shapes.values()) {
      for (const i of list) {
        if (!inScope(i.info.file) || reported.has(i.info.file)) continue
        reported.add(i.info.file)
        add(i.info.file, i.el.index, 'warn', '화면 간 차이', `${component}를 화면마다 다른 모양으로 그렸어요 (${summary}).`, '한 모양으로 맞추고, 새 모양이 필요하면 DESIGN.md부터', REF.components, i.info)
      }
    }
  }
  // shared/ui로 모을 것: 이미 있으면 그것을 쓰고, 없으면 몇 곳에서 직접 그리는지 알린다
  const bySharedUi = new Map()
  for (const i of instances) if (i.sharedUi) bySharedUi.set(i.sharedUi, [...(bySharedUi.get(i.sharedUi) ?? []), i])
  for (const [ui, list] of bySharedUi) {
    const files = new Set(list.map((i) => i.info.file))
    const reported = new Set()
    for (const i of list) {
      if (!inScope(i.info.file) || reported.has(i.info.file)) continue
      if (project.sharedUi.has(ui)) {
        add(i.info.file, i.el.index, 'warn', 'shared/ui 사용', `shared/ui/${ui}.vue가 있어요. ${ui} 모양을 직접 그리지 말고 그것을 써요.`, `import ${ui} from '@/shared/ui/${ui}.vue'`, REF.sharedUi, i.info)
        reported.add(i.info.file)
      } else if (files.size >= 2) {
        add(i.info.file, i.el.index, 'warn', 'shared/ui 후보', `${ui} 모양을 ${files.size}개 파일에서 따로 그리고 있어요 (${fileList(list)}). shared/ui/${ui}.vue가 아직 없어요.`, '이미 있는 모양과 똑같이 맞추고, shared/ui 추가 PR(feature-shared-*)을 사람에게 제안', REF.sharedUi, i.info)
        reported.add(i.info.file)
      }
    }
  }
}

/** 페이지: 틀(<main> + 폭·여백), h1 하나, 화면마다 주 버튼(button-primary) 하나 */
function checkPages(infos, project, instances, inScope, add) {
  const primaryFiles = new Set(instances.filter((i) => i.component === 'button-primary').map((i) => i.info.file))
  for (const info of infos.values()) {
    if (info.layer !== 'pages' || !info.isVue || info.isTest) continue
    const composed = componentFiles(info, infos)
    const touched = inScope(info.file) || [...composed.values()].some((f) => inScope(f))
    if (!touched) continue
    const pageAdd = (index, level, rule, message, fix, ref) => add(info.file, index, level, rule, message, fix, ref, info)
    const root = info.elements.find((e) => e.parent === -1)
    if (inScope(info.file) && root) {
      const rootClasses = root.classes
      if (root.tag !== 'main') {
        pageAdd(root.index, 'warn', '페이지 틀', `페이지 맨 바깥이 <${root.tag}>예요.`, `<main class="${PAGE_CONTAINER.join(' ')} ...">`, REF.layout)
      } else if (rootClasses.length) {
        const missing = PAGE_CONTAINER.filter((c) => !rootClasses.includes(c))
        if (missing.length) pageAdd(root.index, 'warn', '페이지 틀', `다른 화면과 폭·여백이 달라요. 빠진 클래스: ${missing.join(' ')}`, PAGE_CONTAINER.join(' '), REF.layout)
      }
      const h1 = info.elements.filter((e) => e.tag === 'h1')
      if (h1.length !== 1) pageAdd(h1[1]?.index ?? root.index, 'warn', '페이지 틀', `h1이 ${h1.length}개예요. 화면마다 하나 (보이지 않게 하려면 sr-only).`, null, '.agents/skills/kift-review 6')
    }
    let count = 0
    let conditional = false
    const seen = []
    for (const el of info.elements) {
      const own = primaryFiles.has(info.file) && instances.some((i) => i.el === el && i.component === 'button-primary')
      const viaComponent = composed.has(el.tag) && primaryFiles.has(composed.get(el.tag))
      if (!own && !viaComponent) continue
      seen.push(viaComponent ? el.tag : `<${el.tag}>`)
      if (isConditional(info, el)) conditional = true
      else count++
    }
    const total = count + (conditional ? 1 : 0)
    if (total > 1) {
      pageAdd(0, 'warn', '주 버튼 개수', `이 화면에 button-primary가 ${total}개 보여요 (${seen.join(', ')}).`, '가장 중요한 행동 하나만 button-primary, 나머지는 button-secondary', REF.dos)
    }
  }
}

/** 페이지가 쓰는 컴포넌트 이름 → 파일 (feature index.js를 따라가서) */
function componentFiles(info, infos) {
  const out = new Map()
  for (const imp of info.imports) {
    const target = resolveSpec(imp.spec, info.file)
    if (!target) continue
    if (target.endsWith('.vue')) {
      for (const n of imp.names) out.set(n, target)
      continue
    }
    const index = infos.get(`${target.replace(/\/index(\.js)?$/, '')}/index.js`)
    if (!index) continue
    for (const e of index.exports) {
      if (imp.names.includes(e.name) && e.from?.endsWith('.vue')) out.set(e.name, resolveSpec(e.from, index.file))
    }
  }
  return out
}

/** 파트 안내(AGENTS.md) "공개하는 것"이 index.js export와 맞는가: 다른 파트의 AI는 이 문서로 공개 API를 안다 */
function checkFeatureDocs(infos, project, inScope, add) {
  for (const f of project.features) {
    const index = infos.get(`src/features/${f}/index.js`)
    const docFile = `src/features/${f}/AGENTS.md`
    if (!index || !(inScope(index.file) || inScope(docFile))) continue
    const doc = project.featureDocs.get(f)?.text ?? ''
    for (const e of index.exports) {
      if (!new RegExp(`(?<![\\w$])${e.name.replace(/\$/g, '\\$')}(?![\\w$])`).test(doc)) {
        add(index.file, e.index, 'warn', '기능 안내 동기화', `${e.name}를 공개했는데 ${docFile} "공개하는 것"에 없어요.`, '같은 PR에서 AGENTS.md 표에 한 줄 추가', REF.featureDoc, index)
      }
    }
    // 반대로, 문서에만 남은 이름: 지우거나 바꾼 공개 API를 다른 파트의 AI가 계속 쓰게 된다.
    const exported = new Set(index.exports.map((e) => e.name))
    for (const { name, line } of documentedExports(doc)) {
      if (!exported.has(name)) {
        add(docFile, line, 'warn', '기능 안내 동기화', `${name}는 "공개하는 것"에 있는데 index.js가 내보내지 않아요.`, '같은 PR에서 AGENTS.md 표에서 빼거나 이름을 고쳐요', REF.featureDoc)
      }
    }
  }
}

/** 파트 안내 "## 공개하는 것" 표 첫 칸의 이름들 (`useOrder()`, `ORDER_PHASE` → useOrder, ORDER_PHASE) */
function documentedExports(doc) {
  const out = []
  let inSection = false
  doc.split(/\r?\n/).forEach((text, i) => {
    if (/^##\s/.test(text)) inSection = /^##\s+공개하는 것/.test(text)
    const cell = inSection ? /^\|([^|]*)\|/.exec(text)?.[1] : null
    if (!cell) return
    for (const m of cell.matchAll(/`([A-Za-z_$][\w$]*)/g)) out.push({ name: m[1], line: i + 1 })
  })
  return out
}

// ── 파트 범위: 브랜치 이름(feature-<파트>-*)으로 파트를 알고, 그 밖의 파일을 고치면 알린다

export function partFromBranch(branch, features) {
  const m = /^(?:feature|fix)-([a-z0-9]+)-/.exec(branch ?? '')
  if (!m) return null
  if (m[1] === 'shared') return 'shared'
  return features.includes(m[1]) ? m[1] : null
}

/** 파일의 주인 파트 (기능 폴더, 파트의 페이지, 파트의 가짜 응답). 공용 영역이면 null */
export function ownerOf(file, project) {
  const f = /^src\/features\/([^/]+)\//.exec(file)?.[1] ?? /^src\/mocks\/handlers\/([\w-]+)\.js$/.exec(file)?.[1]
  if (f && project.features.includes(f)) return f
  for (const [name, doc] of project.featureDocs) if (doc.pages.includes(file)) return name
  return null
}

export function editableFiles(part, project) {
  const doc = project.featureDocs.get(part)
  return [`src/features/${part}/`, ...(doc?.pages ?? []), `src/mocks/handlers/${part}.js`, ...REGISTRATION_FILES]
}

export function checkPartScope(part, files, project) {
  const findings = []
  if (!part) return findings
  for (const file of files) {
    const owner = ownerOf(file, project)
    if (part === 'shared') {
      if (owner) {
        findings.push({ file, line: 1, level: 'warn', rule: '파트 범위', message: `공용 브랜치에서 ${owner} 파트의 파일을 고쳤어요.`, fix: `공용 PR에는 기능 코드를 섞지 않아요. ${owner} 담당자에게 요청하거나 feature-${owner}-* 브랜치로`, ref: REF.part })
      }
      continue
    }
    if (REGISTRATION_FILES.has(file)) continue
    if (owner === part) continue
    const where = owner ? `${owner} 파트의 파일이에요` : '공용 영역이에요'
    findings.push({
      file, line: 1, level: 'warn', rule: '파트 범위',
      message: `지금 브랜치는 ${part} 파트인데, 이 파일은 ${where}.`,
      fix: owner ? `${owner} 담당자에게 요청해요` : '사람에게 알린 뒤 develop에서 만든 feature-shared-* 별도 PR로',
      ref: REF.part,
    })
  }
  return findings
}
