// DESIGN.md의 토큰을 Tailwind v4 테마(src/styles/tokens.css)로 만든다.
//   npm run design:tokens  → 파일을 다시 만든다
//   npm run design:check   → 다시 만든 결과가 커밋된 파일과 같은지만 확인한다 (다르면 실패)
//
// @google/design.md의 css-tailwind 결과를 이렇게 다듬는다.
// 1. Tailwind 기본 색·글자 크기·모서리를 비운다. DESIGN.md에 있는 값만 쓰게 하기 위해서다.
// 2. 글자 토큰 하나를 `text-<이름>` 클래스 하나로 쓰게 한다 (크기, 줄 간격, 자간, 굵기를 한 번에).
//    따로 나온 leading·tracking·font-weight 변수는 지운다. font-weight 변수는 글꼴 클래스(`font-<이름>`)와 이름이 겹친다.
// 3. 글꼴 뒤에 한글 글꼴을 붙인다. DESIGN.md의 세 글꼴에는 한글이 없다 (DESIGN.md "Kift: 한글").
// 4. 기본 모서리(`DEFAULT`)를 Tailwind의 `rounded` 클래스가 읽는 `--radius`로 옮긴다.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SOURCE = 'DESIGN.md'
const OUTPUT = 'src/styles/tokens.css'
const KOREAN_FALLBACK = '"Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif'

// package.json에 고정한 CLI(@google/design.md)를 node로 직접 실행한다. OS마다 다른 .bin 래퍼를 피하려고.
function exportTailwindCss() {
  const pkgDir = new URL('../node_modules/@google/design.md/', import.meta.url)
  const pkg = JSON.parse(readFileSync(new URL('package.json', pkgDir), 'utf8'))
  const bin = typeof pkg.bin === 'string' ? pkg.bin : Object.values(pkg.bin)[0]
  const cli = fileURLToPath(new URL(bin, pkgDir))
  return execFileSync(process.execPath, [cli, 'export', '--format', 'css-tailwind', SOURCE], { encoding: 'utf8' })
}

function readVars(css) {
  const vars = new Map()
  for (const match of css.matchAll(/^\s*(--[\w-]+):\s*(.+?);\s*$/gm)) vars.set(match[1], match[2])
  return vars
}

function buildTokensCss(exported) {
  const vars = readVars(exported)
  const out = ['  --color-*: initial;', '  --text-*: initial;', '  --radius-*: initial;', '']

  for (const [name, value] of vars) {
    if (name.startsWith('--leading-') || name.startsWith('--tracking-') || name.startsWith('--font-weight-')) continue
    if (name.startsWith('--font-')) {
      out.push(`  ${name}: ${value}, ${KOREAN_FALLBACK};`)
    } else if (name.startsWith('--text-')) {
      const key = name.slice('--text-'.length)
      out.push(`  ${name}: ${value};`)
      const subs = [
        ['line-height', vars.get(`--leading-${key}`)],
        ['letter-spacing', vars.get(`--tracking-${key}`)],
        ['font-weight', vars.get(`--font-weight-${key}`)],
      ]
      for (const [sub, subValue] of subs) if (subValue) out.push(`  ${name}--${sub}: ${subValue};`)
    } else if (name === '--radius-DEFAULT') {
      out.push(`  --radius: ${value};`)
    } else {
      out.push(`  ${name}: ${value};`)
    }
  }

  return [
    '/* 자동 생성 파일: 손으로 고치지 마세요.',
    ' * DESIGN.md를 고친 뒤 `npm run design:tokens`로 다시 만듭니다 (scripts/gen-tokens.mjs). */',
    '@theme {',
    ...out,
    '}',
    '',
  ].join('\n')
}

const css = buildTokensCss(exportTailwindCss())

if (process.argv.includes('--check')) {
  // Windows의 git은 파일을 CRLF로 받을 수 있다 (core.autocrlf). 줄바꿈 차이는 토큰 차이가 아니다.
  const current = existsSync(OUTPUT) ? readFileSync(OUTPUT, 'utf8').replaceAll('\r\n', '\n') : ''
  if (current !== css) {
    console.error(`${OUTPUT}가 DESIGN.md와 다릅니다. \`npm run design:tokens\`를 실행하고 결과를 커밋하세요.`)
    process.exit(1)
  }
  console.log(`${OUTPUT}가 DESIGN.md와 같습니다.`)
} else {
  writeFileSync(OUTPUT, css)
  console.log(`${OUTPUT}를 만들었습니다.`)
}
