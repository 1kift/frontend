// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAuth, useLogin } from '@/features/auth'
import { server } from '@/mocks/server'
import { usePaymentCompletionQuery, usePreparedPaymentQuery } from './payment.queries'

let queryClient
let pinia
let wrapper

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: 2, retryDelay: 0 } } })
  pinia = createPinia()
  localStorage.setItem('kift.accessToken', 'first-account')
})
afterEach(() => {
  wrapper?.unmount()
  queryClient.clear()
  localStorage.clear()
})

function visit(hook) {
  let query
  wrapper = mount({
    setup() {
      query = hook()
      return () => null
    },
  }, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient }]] } })
  return query
}

describe('결제 캐시', () => {
  it('로그아웃하면 구매자와 결제 결과를 버리고 다음 계정은 같은 주소라도 서버에 확인한다', async () => {
    const { prepared, completion, logout, login } = visit(() => ({
      prepared: usePreparedPaymentQuery('order-1'),
      completion: usePaymentCompletionQuery('payment-order-1'),
      logout: useAuth().logout,
      login: useLogin().login,
    }))
    await vi.waitFor(() => {
      expect(prepared.data.value?.customer?.email).toBe('buyer@example.com')
      expect(completion.data.value?.status).toBe('PAID')
    })
    logout()
    await flushPromises()
    expect(prepared.data.value).toBeUndefined()
    expect(completion.data.value).toBeUndefined()
    await vi.waitFor(() => expect(queryClient.getQueryCache().getAll().some((q) => q.state.data)).toBe(false))

    const missing = () => HttpResponse.json({ success: false, error: { code: 'NOT_FOUND', message: '' } }, { status: 404 })
    server.use(http.post('*/api/v1/payments', missing), http.post('*/api/v1/payments/complete', missing))
    await login({ email: 'user1@gmail.com', password: 'asdf1234' })
    await vi.waitFor(() => {
      expect(prepared.error.value?.status).toBe(404)
      expect(completion.error.value?.status).toBe(404)
    })
    expect(prepared.data.value).toBeUndefined()
    expect(completion.data.value).toBeUndefined()
  })

  it('같은 주문에 다시 진입하면 실패한 결제 번호를 재사용하지 않는다', async () => {
    const orderNo = ref('order-1')
    const first = visit(() => usePreparedPaymentQuery(orderNo))
    await vi.waitFor(() => expect(first.data.value?.paymentId).toBe('payment-order-1'))
    wrapper.unmount()
    server.use(http.post('*/api/v1/payments', () => HttpResponse.json({
      success: true,
      data: {
        paymentId: 'replacement', orderName: '쿠폰', totalAmount: 1000,
        storeId: 'store', channelKey: 'channel', currency: 'KRW', payment: 'CARD',
      },
    })))
    const second = visit(() => usePreparedPaymentQuery(orderNo))
    await vi.waitFor(() => expect(second.data.value?.paymentId).toBe('replacement'))
  })

  it('같은 결제 번호로 결과에 다시 들어가면 READY 이후의 PAID를 확인한다', async () => {
    let status = 'READY'
    server.use(http.post('*/api/v1/payments/complete', () => HttpResponse.json({
      success: true, data: { paymentId: 'same-id', orderNo: 'order-1', status },
    })))
    const first = visit(() => usePaymentCompletionQuery('same-id'))
    await vi.waitFor(() => expect(first.data.value?.status).toBe('READY'))
    wrapper.unmount()
    status = 'PAID'
    const second = visit(() => usePaymentCompletionQuery('same-id'))
    await vi.waitFor(() => expect(second.data.value?.status).toBe('PAID'))
  })
})
