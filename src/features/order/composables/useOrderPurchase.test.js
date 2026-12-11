// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { server } from '@/mocks/server'
import { useOrderPurchase } from './useOrderPurchase'

// 지금 백엔드 주문 API의 모양: 숫자 eventId·productId (docs/API.md 협의 3)
const ORDER = { eventId: 1, productId: 1 }

/** 컴포넌트 안에서 useOrderPurchase를 부른다 (useMutation은 VueQueryPlugin이 필요하다). */
function setup() {
  let purchase
  const Host = defineComponent({
    setup() {
      purchase = useOrderPurchase()
      return () => null
    },
  })
  // 앱과 같은 기본값: 변경 요청은 자동으로 다시 보내지 않는다 (src/app/providers)
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: 0 } } })
  mount(Host, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
  return purchase
}

/** POST /orders 요청 수를 센다 */
function countOrders(respond) {
  const counter = { count: 0 }
  server.use(
    http.post('*/api/v1/orders', async (info) => {
      counter.count += 1
      return respond(info)
    }),
  )
  return counter
}

afterEach(() => {
  vi.useRealTimers()
})

describe('useOrderPurchase', () => {
  it('주문이 만들어지면 주문 번호와 결제 마감 시각을 돌려주고, 두 ID를 그대로 보낸다', async () => {
    let body
    server.use(
      http.post('*/api/v1/orders', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ success: true, data: { orderNo: 'order-mock-1' } }, { status: 201 })
      }),
    )
    const { purchase, purchasing, errorMessage } = setup()
    const order = await purchase(ORDER)
    expect(order).toEqual({ orderNo: expect.stringMatching(/^order-mock-/), expiresAt: expect.any(Number) })
    expect(errorMessage.value).toBeNull()
    expect(body).toEqual({ eventId: 1, productId: 1 })
    // 체크아웃으로 이동하기 전에 다시 눌러 두 번째 주문이 생기지 않게 잠긴 채로 둔다
    expect(purchasing.value).toBe(true)
  })

  it('연달아 두 번 눌러도 요청은 한 번만 보낸다', async () => {
    const counter = countOrders(async () => {
      await delay(20)
      return HttpResponse.json({ success: true, data: { orderNo: 'order-1' } }, { status: 201 })
    })
    const { purchase, purchasing } = setup()
    const first = purchase(ORDER)
    const second = purchase(ORDER)
    expect(purchasing.value).toBe(true)
    await expect(second).resolves.toBeNull()
    await expect(first).resolves.toMatchObject({ orderNo: 'order-1' })
    expect(counter.count).toBe(1)
  })

  it('성공한 뒤에 다시 불러도 요청하지 않는다', async () => {
    const counter = countOrders(() =>
      HttpResponse.json({ success: true, data: { orderNo: 'order-1' } }, { status: 201 }),
    )
    const { purchase } = setup()
    await purchase(ORDER)
    await expect(purchase(ORDER)).resolves.toBeNull()
    expect(counter.count).toBe(1)
  })

  it('실패하면 문구를 보여 주고 다시 누를 수 있게 풀린다. 자동으로 다시 보내지 않는다', async () => {
    const counter = countOrders(() =>
      HttpResponse.json(
        { success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: '서버 오류' } },
        { status: 500 },
      ),
    )
    const { purchase, purchasing, errorMessage } = setup()
    await expect(purchase(ORDER)).resolves.toBeNull()
    expect(counter.count).toBe(1)
    expect(purchasing.value).toBe(false)
    expect(errorMessage.value).toBe('주문하지 못했어요. 잠시 후 다시 시도해 주세요.')
  })

  it('다시 누르면 이전 실패 문구를 지운다', async () => {
    const { purchase, errorMessage } = setup()
    await purchase({ eventId: 0, productId: 1 })
    expect(errorMessage.value).toBe('주문 정보가 올바르지 않아요. 페이지를 새로고침해 주세요.')
    await purchase(ORDER)
    expect(errorMessage.value).toBeNull()
  })

  it('서버가 결제 마감 시각을 주지 않으면(지금 백엔드) 요청 직전 서버 기준 시각 + 1분', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.UTC(2026, 11, 4, 3, 0, 0))
    const { purchase } = setup()
    const order = await purchase(ORDER)
    expect(order.expiresAt).toBe(Date.UTC(2026, 11, 4, 3, 1, 0))
  })
})
