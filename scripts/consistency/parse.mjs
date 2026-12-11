// 일관성 검사에서 쓰는 가벼운 파서. 외부 라이브러리 없이 Vue SFC와 JS를 읽는다.
// 목적은 컴파일이 아니라 규칙 검사다. 드문 문법(정규식 리터럴 안의 따옴표 등)은 놓칠 수 있고, 그때는 검사를 건너뛴다.

const HANGUL = /[가-힣]/

/** 글자 위치(index) → 줄 번호(1부터)를 빠르게 찾는 함수를 만든다. */
export function lineIndex(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  return (index) => {
    let lo = 0
    let hi = starts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (starts[mid] <= index) lo = mid
      else hi = mid - 1
    }
    return lo + 1
  }
}

const blank = (s) => s.replace(/[^\n]/g, ' ')

/** JS 주석을 같은 길이의 공백으로 바꾼다 (줄 번호 유지). 문자열과 정규식 리터럴 안은 건드리지 않는다. */
export function blankJsComments(code) {
  let out = ''
  let i = 0
  let lastSignificant = ''
  while (i < code.length) {
    const c = code[i]
    const next = code[i + 1]
    if (c === '/' && next === '/') {
      const end = code.indexOf('\n', i)
      const stop = end === -1 ? code.length : end
      out += blank(code.slice(i, stop))
      i = stop
      continue
    }
    if (c === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2)
      const stop = end === -1 ? code.length : end + 2
      out += blank(code.slice(i, stop))
      i = stop
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const stop = skipString(code, i)
      out += code.slice(i, stop)
      lastSignificant = c
      i = stop
      continue
    }
    if (c === '/' && (lastSignificant === '' || '(,=:[!&|?{};'.includes(lastSignificant))) {
      const stop = skipRegex(code, i)
      out += code.slice(i, stop)
      lastSignificant = '/'
      i = stop
      continue
    }
    if (!/\s/.test(c)) lastSignificant = c
    out += c
    i++
  }
  return out
}

/** 문자열 시작 위치에서 끝 다음 위치를 돌려준다. */
export function skipString(code, start) {
  const quote = code[start]
  let i = start + 1
  while (i < code.length) {
    const c = code[i]
    if (c === '\\') {
      i += 2
      continue
    }
    if (c === quote) return i + 1
    if (c === '\n' && quote !== '`') return i
    i++
  }
  return code.length
}

function skipRegex(code, start) {
  let i = start + 1
  let inClass = false
  while (i < code.length) {
    const c = code[i]
    if (c === '\n') return start + 1 // 정규식이 아니었다 (나눗셈)
    if (c === '\\') {
      i += 2
      continue
    }
    if (c === '[') inClass = true
    else if (c === ']') inClass = false
    else if (c === '/' && !inClass) {
      i++
      while (/[a-z]/i.test(code[i] ?? '')) i++
      return i
    }
    i++
  }
  return start + 1
}

/**
 * .vue 파일을 나눈다. 돌려주는 code는 원문과 길이가 같고, script는 JS 주석을, template은 HTML 주석을,
 * 그 밖(style 등)은 모두 공백으로 바꾼 것이다. 그래서 code의 위치가 원문의 위치와 같다.
 */
export function splitSfc(source) {
  const scripts = []
  for (const m of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
    const start = m.index + m[0].indexOf('>') + 1
    scripts.push({ start, end: start + m[1].length })
  }
  const inScript = (i) => scripts.some((s) => i >= s.start && i < s.end)
  let template = null
  for (const m of source.matchAll(/<template\b[^>]*>/g)) {
    if (inScript(m.index)) continue
    const close = source.lastIndexOf('</template>')
    if (close > m.index) template = { start: m.index + m[0].length, end: close }
    break
  }
  let code = blank(source)
  const put = (start, end, text) => {
    code = code.slice(0, start) + text + code.slice(end)
  }
  for (const s of scripts) put(s.start, s.end, blankJsComments(source.slice(s.start, s.end)))
  if (template) {
    const body = source.slice(template.start, template.end).replace(/<!--[\s\S]*?-->/g, blank)
    put(template.start, template.end, body)
  }
  return { code, scripts, template }
}

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

/**
 * template을 읽어 요소와 글자 조각을 돌려준다.
 * 요소: { tag, attrs: [{ name, value, index }], index, parent(요소 번호 또는 -1) }
 * 글자: { text, index } ({{ }} 안은 빈칸으로)
 */
export function parseTemplate(code, start, end) {
  const elements = []
  const texts = []
  const stack = []
  let i = start
  let textStart = -1
  let textBuf = ''
  const flushText = () => {
    if (textStart !== -1 && textBuf.trim()) texts.push({ text: textBuf, index: textStart })
    textStart = -1
    textBuf = ''
  }
  while (i < end) {
    if (code.startsWith('{{', i)) {
      const close = code.indexOf('}}', i + 2)
      const stop = close === -1 || close > end ? end : close + 2
      if (textStart === -1) textStart = i
      textBuf += ' '.repeat(stop - i)
      i = stop
      continue
    }
    if (code[i] === '<' && code[i + 1] === '/') {
      flushText()
      const close = code.indexOf('>', i)
      const name = code.slice(i + 2, close === -1 ? end : close).trim()
      const at = stack.map((n) => elements[n].tag).lastIndexOf(name)
      if (at !== -1) stack.length = at
      i = close === -1 ? end : close + 1
      continue
    }
    if (code[i] === '<' && /[A-Za-z]/.test(code[i + 1] ?? '')) {
      flushText()
      const tagMatch = /^<([A-Za-z][\w.:-]*)/.exec(code.slice(i, i + 80))
      const tag = tagMatch[1]
      let j = i + tagMatch[0].length
      const attrs = []
      let selfClosing = false
      while (j < end) {
        while (j < end && /\s/.test(code[j])) j++
        if (code[j] === '>') {
          j++
          break
        }
        if (code[j] === '/' && code[j + 1] === '>') {
          selfClosing = true
          j += 2
          break
        }
        const nameMatch = /^[^\s=/>]+/.exec(code.slice(j, j + 200))
        if (!nameMatch) {
          j++
          continue
        }
        const attr = { name: nameMatch[0], value: null, index: j }
        j += nameMatch[0].length
        while (j < end && /\s/.test(code[j])) j++
        if (code[j] === '=') {
          j++
          while (j < end && /\s/.test(code[j])) j++
          const q = code[j]
          if (q === '"' || q === "'") {
            const close = code.indexOf(q, j + 1)
            const stop = close === -1 ? end : close
            attr.value = code.slice(j + 1, stop)
            attr.valueIndex = j + 1
            j = stop + 1
          } else {
            const v = /^[^\s>]+/.exec(code.slice(j, j + 200))
            attr.value = v ? v[0] : ''
            attr.valueIndex = j
            j += attr.value.length
          }
        }
        attrs.push(attr)
      }
      const el = { tag, attrs, index: i, parent: stack.length ? stack[stack.length - 1] : -1 }
      elements.push(el)
      if (!selfClosing && !VOID_TAGS.has(tag.toLowerCase())) stack.push(elements.length - 1)
      i = j
      continue
    }
    if (textStart === -1) textStart = i
    textBuf += code[i]
    i++
  }
  flushText()
  return { elements, texts }
}

export const attr = (el, name) => el.attrs.find((a) => a.name === name)
export const hasAttr = (el, ...names) => el.attrs.some((a) => names.includes(a.name))

/** 따옴표 문자열 리터럴 목록 (주석을 지운 JS 코드에서). */
export function stringLiterals(code, start = 0, end = code.length) {
  const out = []
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g
  re.lastIndex = start
  let m
  while ((m = re.exec(code)) && m.index < end) {
    out.push({ value: m[1] ?? m[2] ?? m[3], index: m.index, quote: m[0][0] })
  }
  return out
}

/** 여는 괄호 위치에서 짝이 맞는 닫는 괄호 위치를 찾는다 (문자열 안은 건너뜀). */
export function matchBracket(code, open) {
  const pairs = { '(': ')', '[': ']', '{': '}' }
  const stack = [pairs[code[open]]]
  let i = open + 1
  while (i < code.length && stack.length) {
    const c = code[i]
    if (c === "'" || c === '"' || c === '`') {
      i = skipString(code, i)
      continue
    }
    if (pairs[c]) stack.push(pairs[c])
    else if (c === stack[stack.length - 1]) stack.pop()
    i++
  }
  return stack.length ? -1 : i - 1
}

/** 객체 리터럴 `{ a: 1, b: { ... } }`의 맨 바깥 항목을 [{ key, value, index }]로 나눈다. */
export function objectEntries(code, open) {
  const close = matchBracket(code, open)
  if (close === -1) return []
  const entries = []
  let depth = 0
  let partStart = open + 1
  const push = (stop) => {
    const raw = code.slice(partStart, stop)
    const m = /^\s*(?:(['"])([^'"]+)\1|([\w$]+))\s*(:)?/.exec(raw)
    if (m && raw.trim()) {
      const key = m[2] ?? m[3]
      const value = m[4] ? raw.slice(m[0].length).trim() : ''
      entries.push({ key, value, index: partStart + raw.search(/\S/) })
    }
  }
  for (let i = open + 1; i < close; i++) {
    const c = code[i]
    if (c === "'" || c === '"' || c === '`') {
      i = skipString(code, i) - 1
      continue
    }
    if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c)) depth--
    else if (c === ',' && depth === 0) {
      push(i)
      partStart = i + 1
    }
  }
  push(close)
  return entries
}

/** import 목록: [{ spec, names, index }] (static import, export from, dynamic import) */
export function parseImports(code) {
  const out = []
  const re = /\bimport\s+(?:([\w$*{}\s,]+?)\s+from\s+)?['"]([^'"]+)['"]|\bexport\s+(?:\*|\{[^}]*\})\s*from\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g
  for (const m of code.matchAll(re)) {
    const spec = m[2] ?? m[3] ?? m[4]
    const names = []
    const clause = m[1] ?? ''
    const braces = /\{([^}]*)\}/.exec(clause)
    if (braces) for (const part of braces[1].split(',')) {
      const n = part.trim().split(/\s+as\s+/).pop()
      if (n) names.push(n)
    }
    const def = clause.replace(/\{[^}]*\}/, '').replace(/,/g, ' ').trim()
    if (def && !def.startsWith('*')) names.push(def.split(/\s+/)[0])
    out.push({ spec, names, index: m.index })
  }
  return out
}

/** export 이름 목록: [{ name, from, index }]. `export { default as X } from './components/X.vue'`는 from이 그 파일 */
export function parseExports(code) {
  const out = []
  for (const m of code.matchAll(/\bexport\s*\{([^}]*)\}\s*(?:from\s*['"]([^'"]+)['"])?/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()
      if (name) out.push({ name, from: m[2] ?? null, index: m.index, isDefault: /^default\b/.test(part.trim()) })
    }
  }
  for (const m of code.matchAll(/\bexport\s+(?:async\s+)?(?:const|let|function\*?|class)\s+([\w$]+)/g)) {
    out.push({ name: m[1], from: null, index: m.index, isDefault: false })
  }
  return out
}

/** 클래스 목록 문자열을 토큰으로 나눈다. Tailwind 클래스처럼 보이지 않는 것은 뺀다. */
export function classTokens(value) {
  return value.split(/\s+/).filter((t) => /^!?[\w:/.\-[\]%#()]+$/.test(t) && /[a-z]/.test(t))
}

/** 문자열이 Tailwind 클래스 목록처럼 보이는가 (script의 상수를 클래스로 쓰는 경우를 찾기 위해) */
export function looksLikeClassList(value) {
  const tokens = value.trim().split(/\s+/)
  if (tokens.length < 2 || HANGUL.test(value)) return false
  if (!tokens.every((t) => /^!?[a-z0-9:/.\-[\]%]+$/.test(t))) return false
  return tokens.some((t) => /(^|:)(bg|text|font|rounded|flex|grid|gap|p[xytrbl]?|m[xytrbl]?|h|w|items|justify|border|shadow)-/.test(t))
}

export const hasHangul = (s) => HANGUL.test(s)

/** variant(md:, hover: 등)를 떼어 [variant, 본체]로 */
export function splitVariant(token) {
  const t = token.replace(/^!/, '')
  const at = t.lastIndexOf(':')
  return at === -1 ? ['', t] : [t.slice(0, at + 1), t.slice(at + 1)]
}
