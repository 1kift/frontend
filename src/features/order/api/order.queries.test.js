// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { useAuth } from '@/features/auth'
import { server } from '@/mocks/server'
import { useOrderCheckoutQuery, useOrderListQuery } from './order.queries'

/** 컴포넌트 안에서 쿼리를 부른다 (useQuery는 VueQueryPlugin이 필요하다). 재시도는 기다리지 않게 간격을 0으로 둔다. */
function setupQuery(useQueryHook) {
  let query
  const Host = defineComponent({
    setup() {
      query = useQueryHook()
      return () => null
    },
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  localStorage.setItem('kift.accessToken', 'order-test')
  const wrapper = mount(Host, { global: { plugins: [createPinia(), [VueQueryPlugin, { queryClient }]] } })
  localStorage.removeItem('kift.accessToken')
  return { query, queryClient, wrapper }
}

function setup(orderNo) {
  return setupQuery(() => useOrderCheckoutQuery(orderNo)).query
}

describe('useOrderListQuery', () => {
  const toResponse = (orderNo) => ({
    orderNo,
    productName: '아메리카노',
    quantity: 1,
    totalPrice: 1000,
    displayStatus: 'PAID',
    payable: false,
    orderedAt: '2026-12-04T12:00:00',
    expiredAt: '2026-12-04T12:01:00',
  })

  /** pages[i]가 i번째 페이지의 주문 번호들이다 */
  function respondWith(pages) {
    server.use(
      http.get('*/api/v1/orders', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'))
        return HttpResponse.json({
          success: true,
          data: { content: pages[page].map(toResponse), page, hasNext: page < pages.length - 1 },
        })
      }),
    )
  }

  it('다음 페이지를 이어 붙인다. 그사이 새 주문이 생겨 밀려온 주문은 한 번만 보여 준다', async () => {
    respondWith([
      ['order-3', 'order-2'],
      ['order-2', 'order-1'],
    ])
    const { query, wrapper } = setupQuery(useOrderListQuery)
    await vi.waitFor(() => expect(query.data.value).toHaveLength(2))
    expect(query.hasNextPage.value).toBe(true)

    await query.fetchNextPage()
    await vi.waitFor(() =>
      expect(query.data.value.map((order) => order.orderNo)).toEqual(['order-3', 'order-2', 'order-1']),
    )
    expect(query.hasNextPage.value).toBe(false)
    wrapper.unmount()
  })

  it('화면을 떠나면 캐시에 남기지 않는다 (다음에 로그인한 사람에게 보이면 안 된다)', async () => {
    respondWith([['order-1']])
    const { query, queryClient, wrapper } = setupQuery(useOrderListQuery)
    await vi.waitFor(() => expect(query.isSuccess.value).toBe(true))
    wrapper.unmount()
    await vi.waitFor(() => expect(queryClient.getQueryCache().getAll()).toHaveLength(0))
  })

  it('내 상품 화면이 아직 열려 있어도 로그아웃하면 이전 주문 목록을 비운다', async () => {
    respondWith([['order-1']])
    const { query, wrapper } = setupQuery(useOrderListQuery)
    await vi.waitFor(() => expect(query.data.value).toHaveLength(1))
    useAuth().logout()
    await flushPromises()
    expect(query.data.value).toBeUndefined()
    wrapper.unmount()
  })

  it('로그인이 필요하면(401) 다시 부르지 않는다', async () => {
    let count = 0
    server.use(
      http.get('*/api/v1/orders', () => {
        count += 1
        return HttpResponse.json(
          { success: false, error: { code: 'TOKEN_EXPIRED', message: '', errors: [] } },
          { status: 401 },
        )
      }),
    )
    const { query } = setupQuery(useOrderListQuery)
    await vi.waitFor(() => expect(query.isError.value).toBe(true))
    expect(count).toBe(1)
  })
})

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
  it('로그아웃하면 결제 전 확인 정보가 사라지고 이전 주문을 캐시에서 버린다', async () => {
    const { query, queryClient, wrapper } = setupQuery(() => useOrderCheckoutQuery('order-private'))
    await vi.waitFor(() => expect(query.data.value?.orderNo).toBe('order-private'))
    useAuth().logout()
    await flushPromises()
    expect(query.data.value).toBeUndefined()
    await vi.waitFor(() => expect(queryClient.getQueryCache().getAll().some((q) => q.state.data)).toBe(false))
    wrapper.unmount()
  })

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
