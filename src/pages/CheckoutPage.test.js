// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { server } from '@/mocks/server'
import { serverNow } from '@/shared/lib/server-time'
import CheckoutPage from './CheckoutPage.vue'

const CHECKOUT_URL = '*/api/v1/orders/:orderNo/checkout'
const UNKNOWN_DEADLINE = '1분 안에 결제하지 않으면'

enableAutoUnmount(afterEach)

async function mountPage(path) {
  const page = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'event-list', component: page },
      { path: '/checkout/:orderNo', name: 'checkout', component: page },
      { path: '/payments/result', name: 'payment-result', component: page },
    ],
  })
  await router.push(path)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  return mount(CheckoutPage, { global: { plugins: [router, [VueQueryPlugin, { queryClient }]] } })
}

/** 결제 전 확인이 남은 시간 remainingMs로 답하게 한다. 서버 시계는 기기와 하루 어긋나 있다. */
function respondRemaining(remainingMs) {
  const toLocal = (ms) => new Date(ms).toISOString().replace('Z', '')
  const serverTime = serverNow() - 24 * 60 * 60_000
  server.use(
    http.get(CHECKOUT_URL, ({ params }) =>
      HttpResponse.json({
        success: true,
        data: {
          orderNo: params.orderNo,
          productName: '아메리카노',
          totalPrice: 1000,
          displayStatus: remainingMs > 0 ? 'AWAITING_PAYMENT' : 'EXPIRED',
          payable: remainingMs > 0,
          expiredAt: toLocal(serverTime + remainingMs),
          serverTime: toLocal(serverTime),
          pendingPaymentId: null,
        },
      }),
    ),
  )
}

const payButton = (wrapper) => wrapper.findAll('button').find((button) => button.text().includes('결제하기'))

// 화면의 now는 1초마다 바뀌어서, 응답이 온 직후에는 남은 시간이 1초까지 크게 보일 수 있다.
describe('CheckoutPage 남은 결제 시간', () => {
  it('주소에 마감 시각이 없어도(내 상품에서 들어옴) 서버가 준 남은 시간을 센다', async () => {
    respondRemaining(30_000)
    const wrapper = await mountPage('/checkout/order-1')
    await vi.waitFor(() => expect(wrapper.find('[role="timer"]').text()).toMatch(/^0:(3[01]|2\d)$/))
    expect(wrapper.text()).not.toContain(UNKNOWN_DEADLINE)
    expect(payButton(wrapper)).toBeDefined()
  })

  it('주소의 마감 시각보다 서버가 준 값을 먼저 쓴다', async () => {
    respondRemaining(20_000)
    const wrapper = await mountPage(`/checkout/order-1?expiresAt=${serverNow() + 50_000}`)
    await vi.waitFor(() => expect(wrapper.find('[role="timer"]').text()).toMatch(/^0:(2[01]|1\d)$/))
  })

  it('서버가 준 마감이 지났으면 결제 버튼 대신 만료 안내를 보여 준다', async () => {
    respondRemaining(-1_000)
    const wrapper = await mountPage('/checkout/order-1')
    await vi.waitFor(() => expect(wrapper.text()).toContain('결제 시간이 지났어요.'))
    expect(payButton(wrapper)).toBeUndefined()
  })

  it('확인 중이면 주소의 값으로 먼저 세고, 주소에도 없으면 안내 문구를 미리 보여 주지 않는다', async () => {
    server.use(http.get(CHECKOUT_URL, () => delay('infinite')))
    const withQuery = await mountPage(`/checkout/order-1?expiresAt=${serverNow() + 50_000}`)
    await vi.waitFor(() => expect(withQuery.find('[role="timer"]').exists()).toBe(true))

    const withoutQuery = await mountPage('/checkout/order-1')
    await vi.waitFor(() => expect(payButton(withoutQuery)).toBeDefined())
    expect(withoutQuery.text()).not.toContain(UNKNOWN_DEADLINE)
  })

  it('확인에 실패하고 주소에도 없으면 안내 문구를 보여 주고 결제는 할 수 있다', async () => {
    server.use(http.get(CHECKOUT_URL, () => HttpResponse.json({}, { status: 500 })))
    const wrapper = await mountPage('/checkout/order-1')
    await vi.waitFor(() => expect(wrapper.text()).toContain(UNKNOWN_DEADLINE))
    expect(payButton(wrapper)).toBeDefined()
  })
})
