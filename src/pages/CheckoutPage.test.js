// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { server } from '@/mocks/server'
import CheckoutPage from './CheckoutPage.vue'
import PaymentResultPage from './PaymentResultPage.vue'

const requestPayment = vi.hoisted(() => vi.fn())
vi.mock('@portone/browser-sdk/v2', () => ({ requestPayment }))

let wrapper
afterEach(() => {
  wrapper?.unmount()
  requestPayment.mockReset()
})

async function checkout(status) {
  const bodies = []
  server.use(
    http.post('*/api/v1/payments/complete', async ({ request }) => {
      const body = await request.json()
      bodies.push(body)
      return HttpResponse.json({ success: true, data: { paymentId: body.paymentId, orderNo: 'order-1', status } })
    }),
  )
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/checkout/:orderNo', name: 'checkout', component: CheckoutPage },
      { path: '/payments/result', name: 'payment-result', component: PaymentResultPage },
      { path: '/', name: 'event-list', component: {} },
      { path: '/me/products', name: 'my-products', component: {} },
    ],
  })
  await router.push('/checkout/order-1')
  wrapper = mount(RouterView, { global: { plugins: [router, [VueQueryPlugin, { queryClient: new QueryClient() }]] } })
  await vi.waitFor(() => expect(wrapper.find('button').exists()).toBe(true))
  await wrapper.get('button').trigger('click')
  return { bodies, router }
}

const response = { transactionType: 'PAYMENT', txId: 'tx-1', paymentId: 'payment-order-1' }
const closed = { ...response, code: 'FAILURE_TYPE_PG', message: '사용자가 결제를 취소하였습니다.' }

describe('결제창 응답과 서버 확인', () => {
  it('결제창을 닫으면 결제 ID와 코드만 한 번 보내고 FAILED 후 새 결제 번호로 다시 시도한다', async () => {
    requestPayment.mockResolvedValueOnce(closed)
    const { bodies, router } = await checkout('FAILED')
    await vi.waitFor(() => expect(wrapper.text()).toContain('다시 결제하기'))
    expect(bodies).toEqual([{ paymentId: 'payment-order-1', code: 'FAILURE_TYPE_PG' }])
    expect(router.currentRoute.value.query).toEqual({ paymentId: 'payment-order-1' })

    server.use(
      http.post('*/api/v1/payments', () =>
        HttpResponse.json({
          success: true,
          data: {
            paymentId: 'payment-2',
            orderName: '쿠폰',
            totalAmount: 1000,
            currency: 'KRW',
            payment: 'CARD',
            storeId: 'store-mock',
            channelKey: 'channel-mock',
          },
        }),
      ),
    )
    requestPayment.mockResolvedValueOnce({ ...response, paymentId: 'payment-2', txId: 'tx-2' })
    await wrapper.get('a[href="/checkout/order-1"]').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('button').exists()).toBe(true))
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(bodies[1]).toEqual({ paymentId: 'payment-2' }))
    expect(requestPayment).toHaveBeenLastCalledWith(expect.objectContaining({ paymentId: 'payment-2' }))
  })

  it('결제창에서 오류를 돌려줘도 서버가 PAID로 확인하면 완료를 보여 준다', async () => {
    requestPayment.mockResolvedValueOnce(closed)
    const { bodies } = await checkout('PAID')
    await vi.waitFor(() => expect(wrapper.text()).toContain('결제가 완료됐어요'))
    expect(bodies).toEqual([{ paymentId: 'payment-order-1', code: 'FAILURE_TYPE_PG' }])
  })

  it('성공 응답은 기존처럼 paymentId만 보내고 서버가 환불하면 취소로 안내한다', async () => {
    requestPayment.mockResolvedValueOnce(response)
    const { bodies } = await checkout('CANCELLED')
    await vi.waitFor(() => expect(wrapper.text()).toContain('결제가 취소됐어요'))
    expect(bodies).toEqual([{ paymentId: 'payment-order-1' }])
  })

  it.each([
    ['응답 없음', undefined],
    ['다른 결제 번호', { ...closed, paymentId: 'other' }],
    ['결제창 호출 오류', { ...response, code: 'FAILURE_TYPE_SDK' }],
  ])('%s 상태에서는 서버에 결제창 종료를 알리지 않는다', async (_, invalid) => {
    requestPayment.mockResolvedValueOnce(invalid)
    const { bodies } = await checkout('FAILED')
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').exists()).toBe(true))
    expect(bodies).toEqual([])
  })
})
