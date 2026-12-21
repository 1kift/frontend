// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { MOCK_EVENT_ID } from '@/mocks/handlers/order'
import { server } from '@/mocks/server'
import { useOrderPurchase } from './useOrderPurchase'

// 이벤트 API가 주는 UUID (docs/API.md "주문")
const ORDER = { eventId: '3f2b8c1e-5a47-4d09-9b6e-7c1d2e3f4a5b' }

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
  it('주문이 만들어지면 주문 번호와 결제 마감 시각을 돌려주고, 이벤트 ID를 그대로 보낸다', async () => {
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
    expect(body).toEqual(ORDER)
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

  it('남은 수량이 없어서 실패한 것만 outOfStock으로 알리고, clearError로 지운다', async () => {
    const { purchase, purchasing, errorMessage, outOfStock, clearError } = setup()
    await purchase({ eventId: 'abc' })
    expect(outOfStock.value).toBe(false)

    await purchase({ eventId: MOCK_EVENT_ID.SOLD_OUT })
    expect(outOfStock.value).toBe(true)
    expect(errorMessage.value).toBe('지금은 남은 수량이 없어요. 잠시 후 다시 확인해 주세요.')

    clearError()
    expect(outOfStock.value).toBe(false)
    expect(errorMessage.value).toBeNull()
    expect(purchasing.value).toBe(false)
  })

  it('다시 누르면 이전 실패 문구를 지운다', async () => {
    const { purchase, errorMessage } = setup()
    await purchase({ eventId: 'abc' })
    expect(errorMessage.value).toBe('주문 정보가 올바르지 않아요. 페이지를 새로고침해 주세요.')
    await purchase(ORDER)
    expect(errorMessage.value).toBeNull()
  })

  it('서버가 준 결제 마감 시각에 오프셋이 없으면(지금 백엔드) 요청 직전 서버 기준 시각 + 1분', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.UTC(2026, 11, 4, 3, 0, 0))
    const { purchase } = setup()
    const order = await purchase({ eventId: crypto.randomUUID() })
    expect(order.expiresAt).toBe(Date.UTC(2026, 11, 4, 3, 1, 0))
  })
})

describe('이미 주문한 이벤트를 다시 구매할 때', () => {
  it('결제를 기다리는 주문이 있으면 그 주문과 실제로 남은 결제 시간을 돌려준다', async () => {
    const NOW = Date.UTC(2026, 11, 4, 3, 0, 0)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    const event = { eventId: crypto.randomUUID() }
    const first = await setup().purchase(event)
    vi.setSystemTime(NOW + 20_000) // 결제 화면에서 뒤로 나와 다시 누른다
    const { purchase, purchasing, errorMessage } = setup()
    await expect(purchase(event)).resolves.toEqual({ orderNo: first.orderNo, expiresAt: NOW + 60_000 })
    expect(errorMessage.value).toBeNull()
    expect(purchasing.value).toBe(true)
  })

  it('남은 시간을 확인하지 못해도 결제를 이어 가게 한다 (마감 시각만 모른다)', async () => {
    const event = { eventId: crypto.randomUUID() }
    const { orderNo } = await setup().purchase(event)
    server.use(http.get('*/api/v1/orders/:orderNo/checkout', () => new HttpResponse(null, { status: 500 })))
    await expect(setup().purchase(event)).resolves.toEqual({ orderNo, expiresAt: null })
  })

  it.each([
    ['PAID', '이미 참여한 이벤트예요. 내 상품에서 확인해 주세요.'],
    ['EXPIRING', '지난 주문을 정리하는 중이에요. 잠시 후 다시 시도해 주세요.'],
  ])('결제를 이어 갈 수 없으면(%s) 이유를 알리고 다시 누를 수 있게 푼다', async (key, message) => {
    const { purchase, purchasing, errorMessage } = setup()
    await expect(purchase({ eventId: MOCK_EVENT_ID[key] })).resolves.toBeNull()
    expect(errorMessage.value).toBe(message)
    expect(purchasing.value).toBe(false)
  })
})
