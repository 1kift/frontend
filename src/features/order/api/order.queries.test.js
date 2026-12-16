// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { server } from '@/mocks/server'
import { useOrderCheckoutQuery } from './order.queries'

/** 컴포넌트 안에서 쿼리를 부른다 (useQuery는 VueQueryPlugin이 필요하다). 재시도는 기다리지 않게 간격을 0으로 둔다. */
function setup(orderNo) {
  let query
  const Host = defineComponent({
    setup() {
      query = useOrderCheckoutQuery(orderNo)
      return () => null
    },
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  mount(Host, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
  return query
}

/** 요청 수를 세고 항상 같은 에러로 답한다 */
function failWith(status, code) {
  const counter = { count: 0 }
  server.use(
    http.get('*/api/v1/orders/:orderNo/checkout', () => {
      counter.count += 1
      return HttpResponse.json({ success: false, error: { code, message: '', errors: [] } }, { status })
    }),
  )
  return counter
}

describe('useOrderCheckoutQuery', () => {
  it('주문을 불러오고, 주문 번호가 바뀌면 그 주문을 다시 불러온다', async () => {
    const orderNo = ref('order-a')
    const query = setup(orderNo)
    await vi.waitFor(() => expect(query.data.value?.orderNo).toBe('order-a'))
    orderNo.value = 'order-b'
    await vi.waitFor(() => expect(query.data.value?.orderNo).toBe('order-b'))
  })

  it.each([
    [401, 'TOKEN_EXPIRED'],
    [404, 'ORDER_NOT_FOUND'],
  ])('%i(%s)는 다시 불러도 같으므로 한 번만 보낸다', async (status, code) => {
    const counter = failWith(status, code)
    const query = setup('order-a')
    await vi.waitFor(() => expect(query.isError.value).toBe(true))
    await flushPromises()
    expect(query.error.value).toMatchObject({ status, code })
    expect(counter.count).toBe(1)
  })

  it('서버 오류는 2번까지 다시 불러온다 (GET)', async () => {
    const counter = failWith(500, 'INTERNAL_ERROR')
    const query = setup('order-a')
    await vi.waitFor(() => expect(query.isError.value).toBe(true))
    expect(counter.count).toBe(3)
  })
})
