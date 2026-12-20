// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { server } from '@/mocks/server'
import { PRODUCT_FILTER } from '../model/admin.model'
import { useAdminProducts } from './useAdminProducts'

const ok = (data) => HttpResponse.json({ success: true, data })
const fail = (status, code) =>
  HttpResponse.json({ success: false, error: { code, message: '', errors: [] } }, { status })
const COFFEE = { code: 'COFFEE-01', name: '아메리카노', price: 4500, stock: 100, deleted: false }
const CHICKEN = { code: 'CHICKEN-01', name: '치킨', price: 20000, stock: 0, deleted: true }

let wrapper
afterEach(() => wrapper.unmount())

function setup({ enabled = ref(true), products = [COFFEE, CHICKEN] } = {}) {
  const searches = []
  const writes = []
  const record = async ({ request }) => {
    const body = await request.json().catch(() => null)
    writes.push([request.method, new URL(request.url).pathname, body])
    return ok(null)
  }
  server.use(
    http.get('*/api/v1/products', ({ request }) => {
      const { keyword = '', includeDeleted } = Object.fromEntries(new URL(request.url).searchParams)
      searches.push({ keyword, includeDeleted })
      return ok({ content: products, page: 0, hasNext: false })
    }),
    http.get('*/api/v1/products/:code', ({ params }) => ok(products.find((product) => product.code === params.code))),
    http.post('*/api/v1/products', record),
    http.put('*/api/v1/products/:code', record),
    http.delete('*/api/v1/products/:code', record),
    http.post('*/api/v1/products/:code/restore', record),
  )
  let state
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  wrapper = mount(
    {
      setup() {
        state = useAdminProducts({ enabled })
        return () => null
      },
    },
    { global: { plugins: [[VueQueryPlugin, { queryClient }]] } },
  )
  return { ...state, searches, writes }
}

describe('useAdminProducts 목록', () => {
  it('관리자인 것을 확인한 뒤에만 불러온다', async () => {
    const enabled = ref(false)
    const { list, searches } = setup({ enabled })
    await flushPromises()
    expect([list.items, searches]).toEqual([null, []])
    enabled.value = true
    await vi.waitFor(() => expect(list.items).toHaveLength(2))
  })

  it('검색 조건은 찾기를 누른 뒤에 쓴다', async () => {
    const { list, search, submitSearch, emptyMessage, searches } = setup({ products: [] })
    await vi.waitFor(() => expect(list.items).toEqual([]))
    expect(emptyMessage.value).toBe('아직 등록한 상품이 없어요.')
    search.value = { keyword: ' 커피 ', filter: PRODUCT_FILTER.ALL }
    await flushPromises()
    expect(searches).toHaveLength(1)
    submitSearch()
    await vi.waitFor(() => expect(searches).toHaveLength(2))
    expect(searches[1]).toEqual({ keyword: '커피', includeDeleted: 'true' })
    expect(emptyMessage.value).toBe('찾는 상품이 없어요.')
  })
})

describe('useAdminProducts 변경', () => {
  it('등록하면 알리고 목록을 다시 불러온다', async () => {
    const { list, editor, openCreate, notice, searches, writes } = setup()
    await vi.waitFor(() => expect(list.items).toHaveLength(2))
    openCreate()
    editor.values = { code: 'cake-01', name: '케이크', price: '35,000', stock: '20' }
    await editor.submit()
    expect(writes).toEqual([['POST', '/api/v1/products', { code: 'CAKE-01', name: '케이크', price: 35000, stock: 20 }]])
    expect([editor.mode, notice.value]).toEqual([null, '케이크 상품을 등록했어요.'])
    await vi.waitFor(() => expect(searches).toHaveLength(2))
  })

  it('수정은 지금 값을 다시 조회해서 채우고, 코드는 주소에만 넣는다', async () => {
    const { editor, openEdit, notice, writes } = setup()
    openEdit({ ...COFFEE, stock: 1 }) // 목록의 재고는 오래된 값일 수 있다
    await vi.waitFor(() => expect(editor.ready).toBe(true))
    expect(editor.values.stock).toBe('100')
    editor.values = { ...editor.values, stock: '50' }
    await editor.submit()
    expect(writes).toEqual([['PUT', '/api/v1/products/COFFEE-01', { name: '아메리카노', price: 4500, stock: 50 }]])
    expect(notice.value).toBe('아메리카노 상품을 수정했어요.')
  })

  it('고치던 상품을 삭제하면 수정 폼도 닫는다', async () => {
    const { editor, openEdit, remove, askRemove, notice, writes } = setup()
    openEdit(COFFEE)
    askRemove(COFFEE)
    expect(writes).toEqual([])
    await remove.submit()
    expect(writes).toEqual([['DELETE', '/api/v1/products/COFFEE-01', null]])
    expect([editor.mode, remove.open, notice.value]).toEqual([null, false, '아메리카노 상품을 삭제했어요.'])
  })

  it('다른 상품을 삭제할 때는 쓰던 폼을 그대로 둔다', async () => {
    const { editor, openCreate, remove, askRemove, notice } = setup()
    openCreate()
    askRemove(COFFEE)
    await remove.submit()
    expect([editor.mode, notice.value]).toEqual(['create', '아메리카노 상품을 삭제했어요.'])
  })

  it('복구는 묻지 않고 바로 하고, 요청 중에는 다시 보내지 않는다', async () => {
    const { restore, restoringCode, notice, writes } = setup()
    const first = restore(CHICKEN)
    restore(CHICKEN)
    expect(restoringCode.value).toBe('CHICKEN-01')
    await first
    expect(writes).toEqual([['POST', '/api/v1/products/CHICKEN-01/restore', null]])
    expect([restoringCode.value, notice.value]).toEqual([null, '치킨 상품을 복구했어요.'])
  })

  it('복구하지 못하면 이유를 보여 주고, 다음 행동을 시작하면 지운다', async () => {
    const { restore, restoreErrorMessage, restoringCode, notice, openCreate } = setup()
    server.use(http.post('*/api/v1/products/:code/restore', () => fail(409, 'PRODUCT_NOT_DELETED')))
    await restore(CHICKEN)
    expect(restoreErrorMessage.value).toContain('이미 복구된 상품')
    expect([restoringCode.value, notice.value]).toEqual([null, null])
    openCreate()
    expect(restoreErrorMessage.value).toBeNull()
  })
})
