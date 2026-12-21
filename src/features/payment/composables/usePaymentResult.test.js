// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { MOCK_PAYMENT_ID } from '@/mocks/handlers/payment'
import { server } from '@/mocks/server'
import { PAYMENT_RESULT_PHASE } from '../model/payment.model'
import { usePaymentResult } from './usePaymentResult'

/** 결제 결과 주소의 쿼리를 받아 컴포넌트 안에서 usePaymentResult를 부른다 */
function setup(query, windowResult) {
  let result
  const Host = defineComponent({
    setup() {
      result = usePaymentResult(ref(query), windowResult)
      return () => null
    },
  })
  // 앱과 같은 기본값(조회는 2번 재시도)을 두고, 결제 확인 조회가 스스로 재시도를 끄는지 본다
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 2 } } })
  localStorage.setItem('kift.accessToken', 'payment-test')
  mount(Host, { global: { plugins: [createPinia(), [VueQueryPlugin, { queryClient }]] } })
  localStorage.removeItem('kift.accessToken')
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
    const { phase, orderNo } = setup({ paymentId: 'pay_1', code: 'IGNORED' })
    expect(phase.value).toBe(PAYMENT_RESULT_PHASE.CONFIRMING)
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.PAID))
    expect(counter.bodies).toEqual([{ paymentId: 'pay_1' }])
    expect(orderNo.value).toBe('order-1')
  })

  it('이전 결제창의 코드와 주소에 적힌 코드를 다른 결제에 보내지 않는다', async () => {
    const counter = countCompletions(() =>
      HttpResponse.json({ success: true, data: { paymentId: 'pay_2', orderNo: 'order-2', status: 'READY' } }),
    )
    const { phase } = setup(
      { paymentId: 'pay_2', code: 'FAILURE_TYPE_PG' },
      { paymentId: 'pay_1', code: 'FAILURE_TYPE_PG' },
    )
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.RETRYABLE))
    expect(counter.bodies).toEqual([{ paymentId: 'pay_2' }])
  })

  it('결제창을 닫은 후 서버 확인에 실패하면 다시 확인할 때도 같은 오류 코드를 보낸다', async () => {
    const result = { paymentId: 'pay_1', code: 'FAILURE_TYPE_PG' }
    const counter = countCompletions(() =>
      HttpResponse.json({ success: false, error: { code: 'INTERNAL_ERROR', message: '오류' } }, { status: 502 }),
    )
    const { phase, retry } = setup({ paymentId: 'pay_1' }, result)
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.UNKNOWN))
    expect(counter.bodies).toEqual([result])
    retry()
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.UNKNOWN))
    expect(counter.bodies).toEqual([result, result])
  })

  it('가짜 응답: 미결제 상태에서 결제창을 닫으면 다시 결제할 수 있다', async () => {
    const query = { paymentId: 'payment-order-1' }
    const { phase, orderNo } = setup(query, { ...query, code: 'FAILURE_TYPE_PG' })
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.RETRYABLE))
    expect(orderNo.value).toBe('order-1')
  })

  it('가짜 응답: 아직 결제되지 않았으면(READY) 다시 결제. 주문 번호로 체크아웃에 돌아간다', async () => {
    const { phase, orderNo } = setup({ paymentId: MOCK_PAYMENT_ID.READY })
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.RETRYABLE))
    expect(orderNo.value).toEqual(expect.any(String))
  })

  it('가짜 응답: 결제 시간이 지나 서버가 환불했으면(CANCELLED) 환불됨', async () => {
    const { phase } = setup({ paymentId: MOCK_PAYMENT_ID.CANCELLED })
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.REFUNDED))
  })

  it('가짜 응답: PortOne 조회에 실패하면(백엔드 502) 확인하지 못함', async () => {
    const { phase, errorMessage } = setup({ paymentId: MOCK_PAYMENT_ID.ERROR })
    await vi.waitFor(() => expect(phase.value).toBe(PAYMENT_RESULT_PHASE.UNKNOWN))
    expect(errorMessage.value).toBe('잠시 후 다시 확인해 주세요. 결제가 됐다면 다시 결제하지 않아도 돼요.')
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
