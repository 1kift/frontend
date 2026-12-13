// 화면 코드가 DESIGN.md 토큰만 쓰는지 검사한다 (npm run design:check에 포함, CI에서 실행).
// Tailwind 기본 색·크기는 tokens.css가 비워서 막히지만, 대괄호 임의값(text-[13px], bg-[#ff0000])은
// Tailwind가 그대로 만들어 주므로 여기서 막는다.
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = 'src'
const SKIP = new Set(['src/styles/tokens.css', 'src/styles/main.css']) // 토큰을 정의하는 곳
const RULES = [
  { exts: ['.vue', '.js'], pattern: /(?<![\w$])[\w:/.-]*-\[[^\]\s]+\]/g, why: '대괄호 임의값 (DESIGN.md 토큰 클래스를 쓰세요)' },
  { exts: ['.vue', '.css'], pattern: /#[0-9a-fA-F]{3,8}\b/g, why: '색 값 직접 사용 (DESIGN.md 색 토큰을 쓰세요)' },
  { exts: ['.vue'], pattern: /(?<![\w-]):?style=/g, why: 'style 속성 (토큰 클래스를 쓰세요)' },
]

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(path)
    else yield path
  }
}

// CLI는 전체를, 편집 훅은 방금 바뀐 파일만 같은 규칙으로 검사한다.
export function designProblems(root, scope = null) {
  const problems = []
  for (const path of walk(join(root, ROOT))) {
    const file = relative(root, path).split(sep).join('/')
    if ((scope && !scope.has(file)) || SKIP.has(file) || file.endsWith('.test.js')) continue
    const rules = RULES.filter((rule) => rule.exts.includes(extname(file)))
    if (!rules.length) continue
    readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
      for (const rule of rules) {
        for (const match of line.matchAll(rule.pattern)) {
          problems.push({ file, line: i + 1, value: match[0], why: rule.why })
        }
      }
    })
  }
  return problems
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const problems = designProblems(process.cwd())
  if (problems.length) {
    const rows = problems.map(({ file, line, value, why }) => `${file}:${line}  ${value}  ← ${why}`)
    console.error(`DESIGN.md에 없는 스타일 값이 ${problems.length}곳 있습니다.\n${rows.join('\n')}`)
    process.exitCode = 1
  } else {
    console.log('화면 코드가 DESIGN.md 토큰만 씁니다.')
  }
}
