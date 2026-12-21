// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { useAuth } from '@/features/auth'
import { server } from '@/mocks/server'
import CheckoutPage from './CheckoutPage.vue'
import PaymentResultPage from './PaymentResultPage.vue'

const requestPayment = vi.hoisted(() => vi.fn())
vi.mock('@portone/browser-sdk/v2', () => ({ requestPayment }))

const order = {
  orderNo: 'one', productName: '커피', quantity: 1, totalPrice: 1000, unitPrice: 1000,
  displayStatus: 'AWAITING_PAYMENT', payable: true, pendingPaymentId: null, buyer: null,
  orderedAt: '2026-12-20T12:00:00', expiredAt: '2026-12-20T12:01:00', serverTime: '2026-12-20T12:00:40',
}
const payment = {
  paymentId: 'pay-new', orderName: '커피', totalAmount: 1000, currency: 'KRW', payment: 'CARD',
  storeId: 'store', channelKey: 'channel', buyer: { name: '구매자', phone: '01000000000', email: 'a@example.com' },
}
const ok = (data) => HttpResponse.json({ success: true, data })
const fail = (status) => HttpResponse.json(
  { success: false, error: { code: 'INTERNAL_ERROR', message: '', errors: [] } }, { status },
)

let wrapper
let router
let client
let calls
let bodies

beforeEach(() => {
  localStorage.setItem('kift.accessToken', 'checkout-test')
  requestPayment.mockReset()
  calls = []
  bodies = []
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  const blank = { template: '<div />' }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/checkout/:orderNo', name: 'checkout', component: CheckoutPage },
      { path: '/payments/result', name: 'payment-result', component: blank },
      { path: '/me/products', name: 'my-products', component: blank },
      { path: '/', name: 'event-list', component: blank },
    ],
  })
})
afterEach(() => {
  wrapper?.unmount()
  client.clear()
  localStorage.clear()
  vi.useRealTimers()
})

async function setup({ checkout = () => ok(order), confirm, prepare = () => ok(payment), query = {} } = {}) {
  server.use(
    http.get('*/api/v1/orders/:orderNo/checkout', ({ params }) => {
      calls.push(['checkout', params.orderNo])
      return checkout(params.orderNo)
    }),
    http.post('*/api/v1/payments/complete', async ({ request }) => {
      const body = await request.json()
      calls.push(['complete', body.paymentId])
      bodies.push(body)
      return confirm ? confirm(body.paymentId) : fail(500)
    }),
    http.post('*/api/v1/payments', async ({ request }) => {
      const { orderNo } = await request.json()
      calls.push(['prepare', orderNo])
      return prepare(orderNo)
    }),
  )
  await router.push({ name: 'checkout', params: { orderNo: 'one' }, query })
  wrapper = mount(RouterView, { global: { plugins: [router, createPinia(), [VueQueryPlugin, { queryClient: client }]] } })
}

const payButton = () => wrapper.find('section[aria-label="결제하기"] button')
const pending = () => ok({ ...order, pendingPaymentId: 'pay-old' })

describe('결제 전 확인', () => {
  it.each([
    ['EXPIRED', '결제 시간이 지났어요'],
    ['PAID', '이미 결제'],
    ['REFUNDED', '환불'],
    ['AWAITING_PAYMENT', '결제할 수 없어요'],
  ])('서버가 결제를 막은 주문(%s)은 결제 준비를 요청하지 않는다', async (displayStatus, message) => {
    await setup({ checkout: () => ok({ ...order, displayStatus, payable: false }) })
    await vi.waitFor(() => expect(wrapper.text()).toContain(message))
    expect(calls).toEqual([['checkout', 'one']])
    expect(payButton().exists()).toBe(false)
  })

  it.each([401, 404])('주문을 확인할 수 없으면(%i) 결제하지 않는다', async (status) => {
    await setup({ checkout: () => fail(status) })
    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(true))
    expect(calls).toEqual([['checkout', 'one']])
    expect(payButton().exists()).toBe(false)
  })

  it('주소에 있는 마감 시각보다 서버가 준 남은 시간을 우선하고 만료 시 결제를 막는다', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    await setup({ query: { expiresAt: '1' } })
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    expect(wrapper.get('[role="timer"]').text()).toBe('0:20')
    await vi.advanceTimersByTimeAsync(20_000)
    expect(payButton().exists()).toBe(false)
    expect(wrapper.text()).toContain('결제 시간이 지났어요')
    expect(calls).toEqual([['checkout', 'one'], ['prepare', 'one']])
  })

  it('주소에 마감 시각이 없어도(내 상품에서 들어옴) 서버가 준 남은 시간을 센다', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    await setup()
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    expect(wrapper.get('[role="timer"]').text()).toBe('0:20')
    expect(wrapper.text()).not.toContain('1분 안에 결제하지 않으면')
  })

  it('백그라운드에서 타이머가 멈췄어도 클릭 순간 마감됐으면 결제창을 열지 않는다', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    await setup()
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    vi.setSystemTime(Date.UTC(2035, 0, 1))
    await payButton().trigger('click')
    expect(requestPayment).not.toHaveBeenCalled()
    expect(payButton().exists()).toBe(false)
  })

  it('주문을 확인한 뒤 준비 단계에서 409가 오면 재주문을 권하지 않고 내 상품으로 안내한다', async () => {
    await setup({ prepare: () => fail(409) })
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain('내 상품'))
    expect(wrapper.get('a').attributes('href')).toBe('/me/products')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(calls).toEqual([['checkout', 'one'], ['prepare', 'one']])
  })

  it('결제 준비 실패 후 사용자가 다시 확인하면 주문부터 조회한다', async () => {
    let paid = false
    await setup({
      checkout: () => paid ? ok({ ...order, displayStatus: 'PAID', payable: false }) : ok(order),
      prepare: () => fail(500),
    })
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain('불러오지 못했어요'))
    paid = true
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('이미 결제'))
    expect(calls).toEqual([['checkout', 'one'], ['prepare', 'one'], ['checkout', 'one']])
  })

  it.each([['PAID', '이미 결제'], ['CANCELLED', '환불']])('기존 결제가 %s이면 새 결제를 준비하지 않는다', async (status, message) => {
    await setup({ checkout: pending, confirm: (paymentId) => ok({ paymentId, orderNo: 'one', status }) })
    await vi.waitFor(() => expect(wrapper.text()).toContain(message))
    expect(calls).toEqual([['checkout', 'one'], ['complete', 'pay-old']])
    expect(payButton().exists()).toBe(false)
  })

  it.each([['FAILED', 'pay-new'], ['READY', 'pay-old']])('기존 결제가 %s이면 확인 후 서버가 준비한 번호로 한 번만 연다', async (status, id) => {
    await setup({
      checkout: pending,
      confirm: (paymentId) => ok({ paymentId, orderNo: 'one', status }),
      prepare: () => ok({ ...payment, paymentId: id }),
    })
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    expect(calls).toEqual([['checkout', 'one'], ['complete', 'pay-old'], ['prepare', 'one']])
    const result = Promise.withResolvers()
    requestPayment.mockReturnValue(result.promise)
    await Promise.all([payButton().trigger('click'), payButton().trigger('click')])
    expect(payButton().attributes('disabled')).toBeDefined()
    expect(requestPayment).toHaveBeenCalledOnce()
    expect(requestPayment.mock.calls[0][0]).toMatchObject({ paymentId: id, totalAmount: 1000, channelKey: 'channel' })
    result.resolve({ paymentId: id })
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/payments/result?paymentId=' + id))
  })

  it('기존 결제 확인 실패 시 결제 준비를 멈추고 직접 다시 확인할 때만 진행한다', async () => {
    let failed = true
    await setup({
      checkout: pending,
      confirm: (paymentId) => failed ? fail(502) : ok({ paymentId, orderNo: 'one', status: 'FAILED' }),
    })
    await vi.waitFor(() => expect(wrapper.text()).toContain('다시 확인'))
    expect(payButton().exists()).toBe(false)
    expect(calls).toEqual([['checkout', 'one'], ['complete', 'pay-old']])
    failed = false
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    expect(calls.slice(-2)).toEqual([['complete', 'pay-old'], ['prepare', 'one']])
  })

  it('다른 주문의 확인 결과가 오면 결제 준비를 중단한다', async () => {
    await setup({ checkout: pending, confirm: (paymentId) => ok({ paymentId, orderNo: 'two', status: 'READY' }) })
    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(true))
    expect(calls).toEqual([['checkout', 'one'], ['complete', 'pay-old']])
    expect(payButton().exists()).toBe(false)
  })

  it('기존 결제를 확인하는 동안 시간이 지났으면 결제 준비를 요청하지 않는다', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    const result = Promise.withResolvers()
    await setup({ checkout: pending, confirm: () => result.promise })
    await vi.waitFor(() => expect(calls).toContainEqual(['complete', 'pay-old']))
    vi.setSystemTime(Date.UTC(2035, 0, 1))
    result.resolve(ok({ paymentId: 'pay-old', orderNo: 'one', status: 'READY' }))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(1000)
    expect(wrapper.text()).toContain('결제 시간이 지났어요')
    expect(calls).toEqual([['checkout', 'one'], ['complete', 'pay-old']])
    expect(payButton().exists()).toBe(false)
  })

  it('결제창 실패 뒤에는 이전 번호를 바로 쓰지 않고 주문과 결제 상태를 다시 확인한다', async () => {
    let opened = false
    await setup({
      checkout: () => opened ? pending() : ok(order),
      confirm: (paymentId) => ok({ paymentId, orderNo: 'one', status: 'FAILED' }),
      prepare: () => ok({ ...payment, paymentId: opened ? 'pay-new' : 'pay-old' }),
    })
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    requestPayment.mockResolvedValueOnce({ code: 'CANCELLED' })
    await payButton().trigger('click')
    await flushPromises()
    expect(payButton().exists()).toBe(false)
    expect(wrapper.get('[role="alert"]').text()).toContain('다시 확인')
    opened = true
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    expect(calls.slice(-3)).toEqual([['checkout', 'one'], ['complete', 'pay-old'], ['prepare', 'one']])
    requestPayment.mockResolvedValueOnce({ paymentId: 'pay-new' })
    await payButton().trigger('click')
    expect(requestPayment.mock.calls.map(([request]) => request.paymentId)).toEqual(['pay-old', 'pay-new'])
  })

  it('결제창을 연 뒤 로그아웃하면 늦게 온 결과로 이동하지 않는다', async () => {
    await setup()
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    const result = Promise.withResolvers()
    requestPayment.mockReturnValue(result.promise)
    await payButton().trigger('click')
    useAuth().logout()
    result.resolve({ paymentId: 'pay-new' })
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('checkout')
    expect(wrapper.text()).not.toContain('커피')
  })

  it('결제창이 열린 사이 기한이 지나도 결제 결과는 서버에서 확인하도록 이동한다', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    await setup()
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    const result = Promise.withResolvers()
    requestPayment.mockReturnValue(result.promise)
    await payButton().trigger('click')
    await vi.advanceTimersByTimeAsync(21_000)
    expect(payButton().exists()).toBe(false)
    result.resolve({ paymentId: 'pay-new' })
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/payments/result?paymentId=pay-new'))
  })
})

// PortOne 브라우저 SDK가 결제창을 닫았을 때 실제로 준 응답 모양 (#69).
describe('결제창 응답과 서버 확인', () => {
  const response = { transactionType: 'PAYMENT', txId: 'tx-1', paymentId: 'pay-new' }
  const closed = { ...response, code: 'FAILURE_TYPE_PG', message: '사용자가 결제를 취소하였습니다.' }
  const confirmAs = (status) => (paymentId) => ok({ paymentId, orderNo: 'one', status })

  // 결과 화면까지 실제로 이동해서 서버에 무엇을 보내는지 본다.
  beforeEach(() => {
    router.addRoute({ path: '/payments/result', name: 'payment-result', component: PaymentResultPage })
  })

  async function payWith(windowResponse, options) {
    await setup(options)
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    requestPayment.mockResolvedValueOnce(windowResponse)
    await payButton().trigger('click')
  }

  it('결제창을 닫으면 결과 화면에서 결제 번호와 코드를 한 번 보내고, FAILED면 다시 결제할 때 새 번호로 연다', async () => {
    let closedOnce = false
    await payWith(closed, {
      checkout: () => closedOnce ? ok({ ...order, pendingPaymentId: 'pay-new' }) : ok(order),
      confirm: confirmAs('FAILED'),
      prepare: () => ok({ ...payment, paymentId: closedOnce ? 'pay-2' : 'pay-new' }),
    })
    await vi.waitFor(() => expect(wrapper.text()).toContain('다시 결제하기'))
    expect(bodies).toEqual([{ paymentId: 'pay-new', code: 'FAILURE_TYPE_PG' }])
    // 오류 코드는 주소에 넣지 않는다.
    expect(router.currentRoute.value.query).toEqual({ paymentId: 'pay-new' })

    closedOnce = true
    await wrapper.get('a[href="/checkout/one"]').trigger('click')
    await vi.waitFor(() => expect(payButton().exists()).toBe(true))
    // 체크아웃은 이전 결제를 코드 없이 다시 확인한 뒤 새 번호를 준비한다.
    expect(bodies[1]).toEqual({ paymentId: 'pay-new' })
    requestPayment.mockResolvedValueOnce({ ...response, paymentId: 'pay-2', txId: 'tx-2' })
    await payButton().trigger('click')
    expect(requestPayment).toHaveBeenLastCalledWith(expect.objectContaining({ paymentId: 'pay-2' }))
    await vi.waitFor(() => expect(bodies[2]).toEqual({ paymentId: 'pay-2' }))
  })

  it('결제창이 오류를 돌려줘도 서버가 PAID로 확인하면 완료를 보여 준다', async () => {
    await payWith(closed, { confirm: confirmAs('PAID') })
    await vi.waitFor(() => expect(wrapper.text()).toContain('결제가 완료됐어요'))
    expect(bodies).toEqual([{ paymentId: 'pay-new', code: 'FAILURE_TYPE_PG' }])
  })

  it('성공 응답은 paymentId만 보내고, 서버가 환불했으면 취소로 안내한다', async () => {
    await payWith(response, { confirm: confirmAs('CANCELLED') })
    await vi.waitFor(() => expect(wrapper.text()).toContain('결제가 취소됐어요'))
    expect(bodies).toEqual([{ paymentId: 'pay-new' }])
  })

  it.each([
    ['응답 없음', undefined],
    ['다른 결제 번호', { ...closed, paymentId: 'other' }],
    ['결제창 호출 오류', { ...response, code: 'FAILURE_TYPE_SDK' }],
  ])('%s이면 결과 화면으로 가지 않고 서버에 결제창 종료를 알리지 않는다', async (_, invalid) => {
    await payWith(invalid, { confirm: confirmAs('FAILED') })
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain('다시 확인'))
    expect(router.currentRoute.value.name).toBe('checkout')
    expect(bodies).toEqual([])
  })
})
