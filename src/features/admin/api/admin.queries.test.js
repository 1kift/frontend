// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, reactive, ref } from 'vue'
import { server } from '@/mocks/server'
import {
  useAdminMemberListQuery,
  useAdminProductListQuery,
  useAdminProductQuery,
  useCreateEventMutation,
  useDeleteProductMutation,
} from './admin.queries'

/** 컴포넌트 안에서 훅을 부른다. 재시도는 기다리지 않게 간격을 0으로 둔다. */
function setup(useHooks) {
  let result
  const Host = defineComponent({
    setup() {
      result = useHooks()
      return () => null
    },
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  const wrapper = mount(Host, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
  return { result, queryClient, wrapper }
}

const toProduct = (code) => ({ code, name: code, price: 0, stock: 0, deleted: false })

/** 상품 목록을 pages로 답하고, 받은 검색 조건을 기록한다 */
function respondProducts(pages) {
  const requests = []
  server.use(
    http.get('*/api/v1/products', ({ request }) => {
      const params = new URL(request.url).searchParams
      requests.push(Object.fromEntries(params))
      const page = Number(params.get('page'))
      return HttpResponse.json({
        success: true,
        data: { content: pages[page].map(toProduct), page, hasNext: page < pages.length - 1 },
      })
    }),
  )
  return requests
}

/** path로 오는 모든 요청에 같은 에러로 답하고 개수를 센다 */
function failWith(path, status, code) {
  const counter = { count: 0 }
  server.use(
    http.all(path, () => {
      counter.count += 1
      return HttpResponse.json({ success: false, error: { code, message: '', errors: [] } }, { status })
    }),
  )
  return counter
}

describe('관리자 목록 조회', () => {
  it('관리자인 것을 확인하기 전(enabled가 false)에는 부르지 않는다', async () => {
    const requests = respondProducts([['A']])
    const enabled = ref(false)
    const { result } = setup(() => useAdminProductListQuery({ keyword: '', includeDeleted: false }, { enabled }))
    await flushPromises()
    expect(requests).toHaveLength(0)
    enabled.value = true
    await vi.waitFor(() => expect(result.data.value).toHaveLength(1))
  })

  it('다음 페이지를 이어 붙인다. 그사이 등록돼 밀려온 줄은 한 번만 보여 준다', async () => {
    respondProducts([
      ['A', 'B'],
      ['B', 'C'],
    ])
    const { result } = setup(() => useAdminProductListQuery({ keyword: '', includeDeleted: false }, { enabled: true }))
    await vi.waitFor(() => expect(result.data.value).toHaveLength(2))
    await result.fetchNextPage()
    await vi.waitFor(() => expect(result.data.value.map((item) => item.code)).toEqual(['A', 'B', 'C']))
    expect(result.hasNextPage.value).toBe(false)
  })

  it('검색 조건을 바꾸면 첫 페이지부터 다시 불러온다', async () => {
    const requests = respondProducts([['A']])
    const filters = reactive({ keyword: '', includeDeleted: false })
    setup(() => useAdminProductListQuery(filters, { enabled: true }))
    await vi.waitFor(() => expect(requests).toHaveLength(1))
    filters.keyword = '커피'
    filters.includeDeleted = true
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    expect(requests[1]).toMatchObject({ keyword: '커피', includeDeleted: 'true', page: '0' })
  })

  it('화면을 떠나면 회원 정보를 캐시에 남기지 않는다', async () => {
    const { result, queryClient, wrapper } = setup(() =>
      useAdminMemberListQuery({ name: '', withdrawn: null }, { enabled: true }),
    )
    await vi.waitFor(() => expect(result.isSuccess.value).toBe(true))
    wrapper.unmount()
    await vi.waitFor(() => expect(queryClient.getQueryCache().getAll()).toHaveLength(0))
  })

  it.each([
    [401, 'TOKEN_EXPIRED', 1],
    [403, 'FORBIDDEN', 1],
    [500, 'INTERNAL_ERROR', 3],
  ])('%i(%s)는 요청을 %i번 보낸다', async (status, code, count) => {
    const counter = failWith('*/api/v1/users', status, code)
    const { result } = setup(() => useAdminMemberListQuery({ name: '', withdrawn: null }, { enabled: true }))
    await vi.waitFor(() => expect(result.isError.value).toBe(true))
    expect(counter.count).toBe(count)
  })
})

describe('useAdminProductQuery', () => {
  it('상품을 고르기 전에는 부르지 않고, 고르면 그 상품을 다시 조회한다', async () => {
    const code = ref(null)
    const { result } = setup(() => useAdminProductQuery(code))
    await flushPromises()
    expect(result.fetchStatus.value).toBe('idle')
    code.value = 'COFFEE-01'
    await vi.waitFor(() => expect(result.data.value?.code).toBe('COFFEE-01'))
  })
})

describe('관리자 변경', () => {
  it('성공하면 상품 목록을 다시 불러온다. 이벤트를 등록해도 재고가 바뀌므로 다시 불러온다', async () => {
    const requests = respondProducts([['A']])
    server.use(http.delete('*/api/v1/products/:code', () => HttpResponse.json({ success: true })))
    server.use(http.post('*/api/v1/events', () => HttpResponse.json({ success: true }, { status: 201 })))
    const { result } = setup(() => ({
      list: useAdminProductListQuery({ keyword: '', includeDeleted: false }, { enabled: true }),
      remove: useDeleteProductMutation(),
      createEvent: useCreateEventMutation(),
    }))
    await vi.waitFor(() => expect(result.list.isSuccess.value).toBe(true))
    await result.remove.mutateAsync('A')
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    await result.createEvent.mutateAsync({ productCode: 'A', price: 1000, stock: 1, openAt: 0, closeAt: 1000 })
    await vi.waitFor(() => expect(requests).toHaveLength(3))
  })

  it('실패해도 자동으로 다시 보내지 않고, 반영됐을 수 있으므로 목록은 다시 불러온다', async () => {
    const requests = respondProducts([['A']])
    const { result } = setup(() => ({
      list: useAdminProductListQuery({ keyword: '', includeDeleted: false }, { enabled: true }),
      remove: useDeleteProductMutation(),
    }))
    await vi.waitFor(() => expect(result.list.isSuccess.value).toBe(true))
    const counter = failWith('*/api/v1/products/A', 500, 'INTERNAL_ERROR')
    await expect(result.remove.mutateAsync('A')).rejects.toMatchObject({ status: 500 })
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    expect(counter.count).toBe(1)
  })
})
