// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { MOCK_PAYMENT_ID } from '@/mocks/handlers/payment'
import { server } from '@/mocks/server'
import { PAYMENT_RESULT_PHASE } from '../model/payment.model'
import { usePaymentResult } from './usePaymentResult'

/** 결제 결과 주소의 쿼리를 받아 컴포넌트 안에서 usePaymentResult를 부른다 */
function setup(query) {
  let result
  const Host = defineComponent({
    setup() {
      result = usePaymentResult(ref(query))
      return () => null
    },
  })
  // 앱과 같은 기본값(조회는 2번 재시도)을 두고, 결제 확인 조회가 스스로 재시도를 끄는지 본다
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 2 } } })
  mount(Host, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
  return result
}

function countCompletions(respond) {
  const counter = { count: 0, bodies: [] }
  server.use(
    http.post('*/api/v1/payments/complete', async ({ request }) => {
      counter.count += 1
      counter.bodies.push(await request.json())
      return respond()
    }),
  )
  return counter
}

describe('usePaymentResult', () => {
  it('서버에 { paymentId }로 확인하고, PAID면 완료와 주문 번호를 알려 준다', async () => {
    const counter = countCompletions(() =>
      HttpResponse.json({ success: true, data: { paymentId: 'pay_1', orderNo: 'order-1', status: 'PAID' } }),
    )
    const { phase, order } = setup({ paymentId: 'pay_1', code: 'IGNORED' })
    expect(phase.value).toBe(PAYMENT_RESULT_PHASE.CONFIRMING)
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.PAID))
    expect(counter.bodies).toEqual([{ paymentId: 'pay_1' }])
    expect(order.value).toEqual({ orderNo: 'order-1', expiresAt: null })
  })

  it('가짜 응답: 완료되지 않았고 결제 시간이 남았으면 다시 결제', async () => {
    const { phase, order } = setup({ paymentId: MOCK_PAYMENT_ID.READY })
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.RETRYABLE))
    expect(order.value).toEqual({ orderNo: expect.any(String), expiresAt: expect.any(Number) })
  })

  it('가짜 응답: 결제 시간이 지났으면 만료', async () => {
    const { phase } = setup({ paymentId: MOCK_PAYMENT_ID.EXPIRED })
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.EXPIRED))
  })

  it('가짜 응답: 없는 결제(404)는 찾을 수 없음', async () => {
    const { phase } = setup({ paymentId: MOCK_PAYMENT_ID.NOT_FOUND })
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.NOT_FOUND))
  })

  it('확인에 실패하면 자동으로 다시 보내지 않고, retry()를 눌렀을 때만 다시 확인한다', async () => {
    let fail = true
    const counter = countCompletions(() =>
      fail
        ? HttpResponse.json({ success: false, error: { code: 'INTERNAL_ERROR', message: '오류' } }, { status: 500 })
        : HttpResponse.json({ success: true, data: { paymentId: 'pay_1', orderNo: 'order-1', status: 'PAID' } }),
    )
    const { phase, errorMessage, retry } = setup({ paymentId: 'pay_1' })
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.UNKNOWN))
    expect(counter.count).toBe(1)
    expect(errorMessage.value).toBe('잠시 후 다시 확인해 주세요. 결제가 됐다면 다시 결제하지 않아도 돼요.')

    fail = false
    retry()
    expect(phase.value).toBe(PAYMENT_RESULT_PHASE.CONFIRMING)
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.PAID))
    expect(counter.count).toBe(2)
    expect(errorMessage.value).toBeNull()
  })

  it('paymentId가 없으면 요청하지 않고 찾을 수 없음', async () => {
    const counter = countCompletions(() => HttpResponse.json({ success: true, data: {} }))
    const { phase } = setup({})
    expect(phase.value).toBe(PAYMENT_RESULT_PHASE.NOT_FOUND)
    await new Promise((r) => setTimeout(r, 20))
    expect(counter.count).toBe(0)
  })
})
