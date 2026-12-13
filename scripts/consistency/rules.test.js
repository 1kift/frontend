// 일관성 규칙 테스트. 가짜 저장소(파일 내용만)로 돌려서 실제 src와 무관하다.
import { describe, expect, it } from 'vitest'
import { buildContext } from './context.mjs'
import { createProject } from './project.mjs'
import { analyze, checkPartScope, partFromBranch } from './rules.mjs'

const tokensCss = `@theme {
  --color-*: initial;
  --color-primary-container: #ff5633;
  --color-on-primary-container: #570b00;
  --color-surface-container-high: #282933;
  --color-surface-container: #1d1f29;
  --color-on-surface: #e1e1ef;
  --color-error-container: #93000a;
  --color-on-error-container: #ffdad6;
  --font-label-numeric: "Space Grotesk";
  --font-label-badge: "Space Grotesk";
  --font-body-md: "Plus Jakarta Sans";
  --text-label-numeric: 28px;
  --spacing-gutter: 1rem;
  --spacing-space-md: 1rem;
  --radius: 0.5rem;
  --radius-md: 0.75rem;
  --radius-full: 9999px;
}`
const designMd = `---
name: test
components:
  button-primary:
    backgroundColor: '{colors.primary-container}'
    textColor: '{colors.on-primary-container}'
    typography: '{typography.label-numeric}'
    rounded: '{rounded.md}'
    height: 56px
  button-secondary:
    backgroundColor: '{colors.surface-container-high}'
    textColor: '{colors.on-surface}'
    typography: '{typography.label-badge}'
    rounded: '{rounded.DEFAULT}'
---
# test`

const PAGE = 'mx-auto w-full max-w-page px-margin md:px-margin-desktop'
const PRIMARY = 'h-14 rounded-md bg-primary-container text-on-primary-container font-label-numeric text-label-numeric'
const vue = (script, template) => `<script setup>\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`

function project(files) {
  return createProject({ files: new Map(Object.entries(files)), tokensCss, designMd })
}
const run = (files, options) => analyze(project(files), options)
const ids = (findings) => findings.map((f) => `${f.level}:${f.rule}`)
const only = (findings, rule) => findings.filter((f) => f.rule === rule)

describe('코드 규칙', () => {
  it('규칙을 지킨 컴포넌트는 문제가 없다', () => {
    const findings = run({
      'src/features/order/components/OrderSummary.vue': vue(
        "import { formatKrw } from '@/shared/lib/format'\ndefineProps({ totalAmount: { type: Number, required: true } })\nconst emit = defineEmits(['submit'])",
        `<button class="${PRIMARY}" @click="emit('submit')">{{ formatKrw(totalAmount) }} 결제하기</button>`,
      ),
    })
    expect(findings).toEqual([])
  })

  it('의존 방향과 다른 feature 내부 import를 막는다', () => {
    const findings = run({
      'src/shared/lib/a.js': "import { x } from '@/features/order'\nexport const a = x",
      'src/features/event/model/event.model.js': "import { y } from '@/features/order/model/order.model'\nexport const b = y",
      'src/features/event/composables/useEvent.js': "import { z } from '@/features/order'\nexport const c = z",
    })
    expect(ids(findings).sort()).toEqual(['error:feature 공개 API', 'error:의존 방향'])
    expect(findings.map((f) => f.line)).toEqual([1, 1])
  })

  it('서버 시각, fetch, env 위치를 지킨다', () => {
    const findings = run({
      'src/features/event/model/event.model.js': [
        '// Date.now()는 주석이라 괜찮다',
        'export const a = () => Date.now()',
        'export const b = () => new Date()',
        'export const c = (t) => new Date(t)',
        'export const d = (q) => q.refetch()',
        "export const e = () => fetch('/api')",
        'export const f = import.meta.env.VITE_X',
      ].join('\n'),
      'src/shared/lib/server-time.js': 'export const serverNow = () => Date.now()',
      'src/app/main.js': 'if (import.meta.env.DEV) console.log(1)',
    })
    expect(findings.map((f) => `${f.rule}:${f.line}`)).toEqual(['서버 시각:2', '서버 시각:3', 'fetch 위치:6', 'env 위치:7'])
  })

  it('props는 객체 문법에 type과 required/default, 쓴 emit은 모두 선언한다', () => {
    const findings = run({
      'src/features/order/components/OrderA.vue': vue("defineProps(['price'])", '<p>가격</p>'),
      'src/features/order/components/OrderB.vue': vue(
        "defineProps({ price: Number, label: { type: String }, isLoading: { type: Boolean, default: false } })\nconst emit = defineEmits(['on-submit'])",
        `<button @click="emit('submit')">구매</button>`,
      ),
    })
    expect(ids(findings)).toEqual([
      'error:props 계약',
      'error:props 계약',
      'error:props 계약',
      'error:emits 계약',
      'warn:공통 이름',
      'warn:공통 이름',
    ])
  })

  it('feature 템플릿 밖의 파일 이름을 막는다', () => {
    const findings = run({
      'src/features/order/utils/helper.js': 'export const a = 1',
      'src/features/order/components/Summary.vue': vue('', '<p>요약</p>'),
      'src/pages/checkout.vue': vue('', '<main><h1>결제</h1></main>'),
    })
    expect(only(findings, '파일 템플릿')).toHaveLength(3)
  })
})

describe('디자인 토큰과 문구', () => {
  it('토큰에 없는 클래스를 찾고 같은 값의 토큰을 알려 준다', () => {
    const findings = run({
      'src/features/order/components/OrderA.vue': vue(
        '',
        '<p class="p-4 gap-0 bg-gray-800 text-sm rounded-2xl font-bold font-label-numeric text-label-numeric bg-on-surface/50">글</p>',
      ),
    })
    const tokenFindings = only(findings, '토큰 밖 클래스')
    expect(tokenFindings.map((f) => f.message.split(' ')[0])).toEqual(['p-4는', 'bg-gray-800는', 'text-sm는', 'rounded-2xl는', 'font-bold는'])
    expect(tokenFindings[0].fix).toBe('p-space-md')
    expect(tokenFindings.at(-1).level).toBe('warn')
  })

  it('글자 토큰은 font-와 text-를 같은 variant로 짝지어 쓴다', () => {
    const findings = run({
      'src/features/order/components/OrderA.vue': vue(
        "const big = 'font-label-numeric text-label-numeric'",
        '<div><p class="font-label-badge md:font-body-md md:text-body-md">a</p><p :class="big">b</p></div>',
      ),
    })
    expect(only(findings, '글자 토큰').map((f) => f.message)).toEqual(['font-label-badge에 짝 text-label-badge가 없어요 (크기·굵기가 빠져요).'])
  })

  it('화면 문구의 말투와 표기를 본다', () => {
    const findings = run({
      'src/features/order/model/order.model.js': "export const STATUS = ['OPEN']\nexport const msg = () => '주문이 완료되었습니다.'",
      'src/features/order/components/OrderA.vue': vue('', '<p aria-label="1,000원 결제">₩1,000 OPEN</p>'),
    })
    expect(findings.map((f) => `${f.file.split('/').pop()}:${f.rule}`).sort()).toEqual([
      'OrderA.vue:금액 하드코딩',
      'OrderA.vue:문구',
      'OrderA.vue:문구',
      'order.model.js:문구',
    ])
  })
})

describe('화면 사이의 어우러짐', () => {
  const button = (cls) => vue("const emit = defineEmits(['submit'])", `<button class="${cls}" @click="emit('submit')">구매</button>`)

  it('DESIGN.md components와 다른 모양, 화면마다 다른 모양을 알린다', () => {
    const findings = run({
      'src/features/order/components/OrderBuy.vue': button(PRIMARY),
      'src/features/payment/components/PaymentPay.vue': button('h-12 rounded-md bg-primary-container text-on-primary-container font-label-badge text-label-badge'),
    })
    const pay = findings.filter((f) => f.file.endsWith('PaymentPay.vue'))
    expect(ids(pay).sort()).toEqual(['warn:DESIGN 컴포넌트', 'warn:DESIGN 컴포넌트', 'warn:shared/ui 후보', 'warn:화면 간 차이'])
    expect(only(pay, '화면 간 차이')[0].message).toContain('h-12 rounded-md: PaymentPay.vue / h-14 rounded-md: OrderBuy.vue')
  })

  it('shared/ui 컴포넌트가 생기면 직접 그리지 말라고 한다', () => {
    const findings = run({
      'src/shared/ui/Button.vue': button(PRIMARY),
      'src/features/order/components/OrderBuy.vue': button(PRIMARY),
    })
    expect(ids(findings)).toEqual(['warn:shared/ui 사용'])
  })

  it('조건으로 하나만 보이는 주 버튼은 하나로 센다', () => {
    const base = {
      'src/features/order/components/OrderBuy.vue': button(PRIMARY),
      'src/features/order/index.js': "export { default as OrderBuy } from './components/OrderBuy.vue'",
      'src/features/order/AGENTS.md': '| 상태 | 시작 |\n`OrderBuy`',
    }
    const page = (body) =>
      vue("import { OrderBuy } from '@/features/order'", `<main class="${PAGE}"><h1 class="sr-only">이벤트</h1>${body}</main>`)
    const twoAlways = run({ ...base, 'src/pages/EventPage.vue': page(`<OrderBuy /><a class="${PRIMARY}">더보기</a>`) })
    const oneEach = run({ ...base, 'src/pages/EventPage.vue': page(`<OrderBuy v-if="a" /><a v-else class="${PRIMARY}">더보기</a>`) })
    expect(only(twoAlways, '주 버튼 개수')).toHaveLength(1)
    expect(only(oneEach, '주 버튼 개수')).toHaveLength(0)
  })

  it('페이지 틀(폭·여백, h1 하나)을 다른 화면과 맞춘다', () => {
    const findings = run({
      'src/pages/APage.vue': vue('', '<main class="mx-auto px-margin"><p>내용</p></main>'),
      'src/pages/BPage.vue': vue('', '<main><h1>자리표시자</h1></main>'),
    })
    expect(only(findings, '페이지 틀').map((f) => f.file)).toEqual(['src/pages/APage.vue', 'src/pages/APage.vue'])
  })

  it('공개한 이름이 파트 안내(AGENTS.md)에 없으면 알린다', () => {
    const findings = run({
      'src/features/order/index.js': "export { useOrder } from './composables/useOrder'\nexport { getPrice } from './model/order.model'",
      'src/features/order/AGENTS.md': '| `useOrder()` | 주문 |',
    })
    expect(only(findings, '기능 안내 동기화').map((f) => f.message)).toEqual([
      'getPrice를 공개했는데 src/features/order/AGENTS.md "공개하는 것"에 없어요.',
    ])
  })

  it('파트 안내 "공개하는 것"에 적었는데 index.js가 내보내지 않으면 알린다', () => {
    const findings = run({
      'src/features/order/index.js': "export { useOrder, ORDER_PHASE } from './composables/useOrder'",
      'src/features/order/AGENTS.md': [
        '# order',
        '| 쓰는 곳 | `OldPage.vue` |',
        '## 공개하는 것 (`index.js`)',
        '| 이름 | 하는 일 |',
        '|---|---|',
        '| `useOrder()`, `ORDER_PHASE` | 주문 |',
        '| `OrderCard` | 지운 카드. props `orderNo` |',
        '## 주의할 점',
        '| `NotExport` | 공개하는 것 밖의 표 |',
      ].join('\n'),
    })
    expect(only(findings, '기능 안내 동기화').map((f) => `${f.file}:${f.line} ${f.message}`)).toEqual([
      'src/features/order/AGENTS.md:7 OrderCard는 "공개하는 것"에 있는데 index.js가 내보내지 않아요.',
    ])
  })

  it('scope에 든 파일의 문제만 돌려준다', () => {
    const files = {
      'src/features/order/model/order.model.js': 'export const a = () => Date.now()',
      'src/features/event/model/event.model.js': 'export const b = () => Date.now()',
    }
    expect(run(files, { scope: new Set(['src/features/event/model/event.model.js']) }).map((f) => f.file)).toEqual([
      'src/features/event/model/event.model.js',
    ])
  })
})

describe('파트 범위', () => {
  const p = project({
    'src/features/order/index.js': '',
    'src/features/payment/index.js': '',
    'src/features/payment/AGENTS.md': '| 고칠 수 있는 파일 | `src/features/payment/`, `src/pages/CheckoutPage.vue` |',
  })

  it('브랜치 이름에서 파트를 읽는다', () => {
    expect(partFromBranch('feature-payment-result', p.features)).toBe('payment')
    expect(partFromBranch('fix-order-timer', p.features)).toBe('order')
    expect(partFromBranch('feature-shared-hook', p.features)).toBe('shared')
    expect(partFromBranch('feature-coupon-x', p.features)).toBe(null)
    expect(partFromBranch('develop', p.features)).toBe(null)
  })

  it('파트 밖 파일과 공용 영역을 알리고, 내 파일과 등록 파일은 통과시킨다', () => {
    const findings = checkPartScope(
      'payment',
      ['src/features/payment/a.js', 'src/pages/CheckoutPage.vue', 'src/app/router/routes.js', 'src/features/order/b.js', 'docs/API.md'],
      p,
    )
    expect(findings.map((f) => [f.file, f.message.split(', ')[1]])).toEqual([
      ['src/features/order/b.js', '이 파일은 order 파트의 파일이에요.'],
      ['docs/API.md', '이 파일은 공용 영역이에요.'],
    ])
  })

  it('공용 브랜치에서는 기능 코드를 고치면 알린다', () => {
    const findings = checkPartScope('shared', ['src/shared/lib/a.js', 'src/pages/CheckoutPage.vue', 'docs/HARNESS.md'], p)
    expect(findings.map((f) => f.file)).toEqual(['src/pages/CheckoutPage.vue'])
  })
})

describe('팀 컨텍스트 지도', () => {
  it('공용 코드, 파트별 공개 API와 props, 화면 기준을 보여 준다', () => {
    const p = project({
      'src/shared/lib/format.js': 'export function formatKrw() {}',
      'src/features/order/index.js': "export { default as OrderBuy } from './components/OrderBuy.vue'\nexport { useOrder } from './composables/useOrder'",
      'src/features/order/components/OrderBuy.vue': vue(
        "defineProps({ price: { type: Number, required: true }, loading: { type: Boolean, default: false } })\ndefineEmits(['submit'])",
        '<p>구매</p>',
      ),
      'src/features/order/AGENTS.md': '| 상태 | 구매 버튼이 있다 |',
      'src/features/event/index.js': 'export {}',
    })
    const text = buildContext(p, { branch: 'feature-order-buy', part: 'order' })
    expect(text).toContain('- shared/lib/format.js: formatKrw')
    expect(text).toContain('- order (상태: 구매 버튼이 있다): OrderBuy(price, loading → submit), useOrder')
    expect(text).toContain('- event: 아직 공개한 것 없음')
    expect(text).toContain('- button-primary: bg-primary-container text-on-primary-container font-label-numeric text-label-numeric rounded-md h-14')
    expect(text).toContain('브랜치 feature-order-buy: order 파트.')
  })
})
