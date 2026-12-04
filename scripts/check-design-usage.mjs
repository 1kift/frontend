// 화면 코드가 DESIGN.md 토큰만 쓰는지 검사한다 (npm run design:check에 포함, CI에서 실행).
// Tailwind 기본 색·크기는 tokens.css가 비워서 막히지만, 대괄호 임의값(text-[13px], bg-[#ff0000])은
// Tailwind가 그대로 만들어 주므로 여기서 막는다.
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const ROOT = 'src'
const SKIP = new Set([join(ROOT, 'styles', 'tokens.css'), join(ROOT, 'styles', 'main.css')]) // 토큰을 정의하는 곳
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

const problems = []
for (const file of walk(ROOT)) {
  if (SKIP.has(file) || file.endsWith('.test.js')) continue
  const ext = extname(file)
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      if (!rule.exts.includes(ext)) continue
      for (const match of line.matchAll(rule.pattern)) problems.push(`${file}:${i + 1}  ${match[0]}  ← ${rule.why}`)
    }
  })
}

if (problems.length > 0) {
  console.error(`DESIGN.md에 없는 스타일 값이 ${problems.length}곳 있습니다.\n${problems.join('\n')}`)
  process.exit(1)
}
console.log('화면 코드가 DESIGN.md 토큰만 씁니다.')
