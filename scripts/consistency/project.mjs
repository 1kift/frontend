// 검사에 필요한 저장소 정보를 모은다: 화면 코드, 디자인 토큰, DESIGN.md 컴포넌트 정의, 파트 안내, 라우트.
// createProject는 파일 내용만 받는 순수 함수라서 테스트에서 가짜 저장소로 쓸 수 있다.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const toPosix = (p) => p.split(sep).join('/')

function* walk(dir) {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(path)
    else yield path
  }
}

/** 디스크에서 읽어 createProject에 넘긴다. */
export function loadProject(root) {
  // Windows의 git은 파일을 CRLF로 받을 수 있다. 아래 검사는 모두 LF를 기준으로 읽는다.
  const readText = (abs) => readFileSync(abs, 'utf8').replaceAll('\r\n', '\n')
  const read = (p) => (existsSync(join(root, p)) ? readText(join(root, p)) : '')
  const files = new Map()
  for (const abs of walk(join(root, 'src'))) {
    const rel = toPosix(relative(root, abs))
    if (/\.(vue|js|md)$/.test(rel)) files.set(rel, readText(abs))
  }
  return createProject({
    files,
    tokensCss: read('src/styles/tokens.css'),
    mainCss: read('src/styles/main.css'),
    designMd: read('DESIGN.md'),
    parts: readAssignments(read('docs/HARNESS.md')).map(({ part }) => part),
  })
}

/** docs/HARNESS.md 5절 분담 표 → [{ part, names }]. 담당이 없는 파트(`미정`)는 names가 비어 있다. */
export function readAssignments(harnessMd) {
  const section = harnessMd.split(/^## 5\. /m)[1]?.split(/^## /m)[0] ?? ''
  return [...section.matchAll(/^\| *`([a-z0-9]+)`[^|\n]*\| *([^|\n]+)\|/gm)].map(([, part, names]) => ({
    part,
    names: names.split(',').map((name) => name.trim()).filter((name) => name && name !== '미정'),
  }))
}

/** parts: 분담 표에 있는 파트. 폴더가 아직 없는 새 파트도 담당자가 시작할 수 있게 features에 넣는다. */
export function createProject({ files, tokensCss = '', mainCss = '', designMd = '', parts = [] }) {
  const tokens = readTokens(tokensCss, mainCss)
  const folders = [...files.keys()].map((p) => /^src\/features\/([^/]+)\//.exec(p)?.[1]).filter(Boolean)
  const features = [...new Set([...folders, ...parts])].sort()
  const featureDocs = new Map(features.map((f) => [f, readFeatureDoc(files.get(`src/features/${f}/AGENTS.md`) ?? '')]))
  const sharedUi = new Set(
    [...files.keys()].map((p) => /^src\/shared\/ui\/([A-Z]\w*)\.vue$/.exec(p)?.[1]).filter(Boolean),
  )
  return {
    files,
    tokens,
    designComponents: readDesignComponents(designMd, tokens),
    features,
    featureDocs,
    sharedUi,
    routes: readRoutes(files),
  }
}

function readTokens(tokensCss, mainCss) {
  const names = (css, prefix) =>
    [...css.matchAll(new RegExp(`^\\s*--${prefix}-([\\w-]+?):`, 'gm'))].map((m) => m[1]).filter((n) => !n.includes('--') && n !== '*')
  const spacing = new Map()
  for (const m of tokensCss.matchAll(/^\s*--spacing-([\w-]+):\s*([\d.]+)rem;/gm)) spacing.set(m[1], Number(m[2]) * 16)
  const radius = new Set(names(tokensCss, 'radius'))
  if (/^\s*--radius:/m.test(tokensCss)) radius.add('DEFAULT')
  return {
    colors: new Set(names(tokensCss, 'color')),
    typography: new Set(names(tokensCss, 'font')),
    spacing,
    radius,
    shadows: new Set(names(mainCss, 'shadow')),
    containers: new Set(names(mainCss, 'container')),
  }
}

/**
 * DESIGN.md front matter의 components를 화면 코드 클래스로 바꾼다.
 * 예: button-primary → { bg: 'bg-primary-container', font: 'label-numeric', rounded: 'rounded-md', height: 'h-14' }
 */
export function readDesignComponents(designMd, tokens) {
  const front = /^---\n([\s\S]*?)\n---/.exec(designMd)?.[1] ?? ''
  const lines = front.split('\n')
  const start = lines.findIndex((l) => /^components:\s*$/.test(l))
  const components = new Map()
  if (start === -1) return components
  let current = null
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break
    const name = /^ {2}([\w-]+):\s*$/.exec(line)
    if (name) {
      current = { name: name[1], raw: {} }
      components.set(current.name, current)
      continue
    }
    const kv = /^ {4}(\w+):\s*['"]?(.*?)['"]?\s*$/.exec(line)
    if (kv && current) current.raw[kv[1]] = kv[2]
  }
  const ref = (v, group) => new RegExp(`^\\{${group}\\.([\\w-]+)\\}$`).exec(v ?? '')?.[1] ?? null
  for (const c of components.values()) {
    const bg = ref(c.raw.backgroundColor, 'colors')
    const text = ref(c.raw.textColor, 'colors')
    const rounded = ref(c.raw.rounded, 'rounded')
    const px = (v) => (/^(\d+)px$/.exec(v ?? '') ? Number(/^(\d+)px$/.exec(v)[1]) : null)
    const height = px(c.raw.height)
    const padding = px(c.raw.padding)
    const spacingName = padding == null ? null : [...tokens.spacing].find(([, v]) => v === padding)?.[0]
    c.classes = {
      bg: bg && `bg-${bg}`,
      text: text && `text-${text}`,
      font: ref(c.raw.typography, 'typography'),
      rounded: rounded && (rounded === 'DEFAULT' ? 'rounded' : `rounded-${rounded}`),
      height: height && height % 4 === 0 ? `h-${height / 4}` : null,
      padding: spacingName ? `p-${spacingName}` : null,
    }
  }
  return components
}

/** 파트 안내(AGENTS.md)의 표에서 상태와 고칠 수 있는 파일(페이지)을 읽는다. 담당자는 docs/HARNESS.md 5절 분담 표가 원본이다. */
function readFeatureDoc(text) {
  const row = (label) => new RegExp(`^\\|\\s*${label}\\s*\\|(.*)\\|\\s*$`, 'm').exec(text)?.[1].trim() ?? ''
  const editable = row('고칠 수 있는 파일')
  return {
    text,
    status: row('상태'),
    pages: [...editable.matchAll(/`(src\/pages\/[\w-]+\.vue)`/g)].map((m) => m[1]),
  }
}

function readRoutes(files) {
  const routes = []
  for (const [file, dev] of [
    ['src/app/router/routes.js', false],
    ['src/app/router/dev-routes.js', true],
  ]) {
    const text = files.get(file) ?? ''
    for (const m of text.matchAll(/path:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'[\s\S]*?@\/pages\/([\w-]+)\.vue/g)) {
      routes.push({ path: m[1], name: m[2], page: m[3], dev })
    }
  }
  return routes
}
