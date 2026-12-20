// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { server } from '@/mocks/server'
import { useAdminEvents } from './useAdminEvents'

const ok = (data) => HttpResponse.json({ success: true, data })
const fail = (status, code) =>
  HttpResponse.json({ success: false, error: { code, message: '', errors: [] } }, { status })
const pageOf = (content) => ok({ content, page: 0, hasNext: false })

const OPEN_AT = Date.parse('2030-12-04T12:00:00+09:00')
const EVENT = { eventId: 'e1', price: 1000, openAt: OPEN_AT, closeAt: OPEN_AT + 1_800_000 }
const DETAIL_RESPONSE = {
  eventId: 'e1',
  productCode: 'COFFEE-01',
  productName: '아메리카노',
  price: 1000,
  totalStock: 10,
  remainingStock: 10,
  openAt: '2030-12-04T12:00:00',
  closeAt: '2030-12-04T12:30:00',
}
const COFFEE = { code: 'COFFEE-01', name: '아메리카노', price: 4500, stock: 90, deleted: false }
const FORM = { productCode: 'COFFEE-01', price: '1,000', stock: '10', openAt: '2030-12-04T12:00', closeAt: '2030-12-04T12:30' }
const BODY = { productCode: 'COFFEE-01', price: 1000, stock: 10, openAt: '2030-12-04T12:00:00', closeAt: '2030-12-04T12:30:00' }

let wrapper
afterEach(() => wrapper.unmount())

function setup({ enabled = ref(true), products = [COFFEE] } = {}) {
  const calls = { list: 0, products: 0, detail: 0 }
  const writes = []
  const record = async ({ request }) => {
    const body = await request.json().catch(() => null)
    writes.push([request.method, new URL(request.url).pathname, body])
    return ok(null)
  }
  server.use(
    http.get('*/api/v1/events', () => {
      calls.list += 1
      const { eventId, price, openAt, closeAt } = DETAIL_RESPONSE
      return pageOf([{ eventId, price, openAt, closeAt, status: 'OPEN' }])
    }),
    http.get('*/api/v1/events/:eventId', () => {
      calls.detail += 1
      return ok(DETAIL_RESPONSE)
    }),
    http.get('*/api/v1/products', () => {
      calls.products += 1
      return pageOf(products)
    }),
    http.post('*/api/v1/events', record),
    http.put('*/api/v1/events/:eventId', record),
    http.delete('*/api/v1/events/:eventId', record),
  )
  let state
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  wrapper = mount(
    {
      setup() {
        state = useAdminEvents({ enabled })
        return () => null
      },
    },
    { global: { plugins: [[VueQueryPlugin, { queryClient }]] } },
  )
  return { ...state, calls, writes }
}

describe('useAdminEvents 조회', () => {
  it('관리자인 것을 확인하기 전에는 관리자 API를 부르지 않는다', async () => {
    const { openCreate, calls } = setup({ enabled: ref(false) })
    openCreate()
    await flushPromises()
    expect([calls.products, calls.detail]).toEqual([0, 0])
  })

  it('목록은 event 파트의 목록을 쓴다', async () => {
    const { list } = setup()
    await vi.waitFor(() => expect(list.items).toEqual([EVENT]))
  })

  it('상세를 열면 상품 이름과 재고를 불러오고, 닫으면 비운다', async () => {
    const { detail, openDetail } = setup()
    openDetail(EVENT)
    expect([detail.id, detail.event]).toEqual(['e1', null])
    await vi.waitFor(() => expect(detail.event).toMatchObject({ productName: '아메리카노', remainingStock: 10 }))
    detail.close()
    expect([detail.id, detail.event]).toEqual([null, null])
  })

  it('상세를 불러오지 못하면 이유를 준다', async () => {
    const { detail, openDetail } = setup()
    server.use(http.get('*/api/v1/events/:eventId', () => fail(404, 'EVENT_NOT_FOUND')))
    openDetail(EVENT)
    await vi.waitFor(() => expect(detail.errorMessage).toContain('없는 이벤트'))
  })

  it('표 위의 카드는 한 번에 하나만 연다', async () => {
    const { detail, openDetail, editor, openCreate, openEdit } = setup()
    openDetail(EVENT)
    openCreate()
    expect([detail.id, editor.mode]).toEqual([null, 'create'])
    openDetail(EVENT)
    expect([detail.id, editor.mode]).toEqual(['e1', null])
    openEdit(EVENT)
    expect([detail.id, editor.mode]).toEqual([null, 'edit'])
  })
})

describe('useAdminEvents 상품 선택지', () => {
  it('폼을 열 때 불러오고, 남은 재고를 함께 보여 준다', async () => {
    const { openCreate, form, calls } = setup()
    await flushPromises()
    expect(calls.products).toBe(0)
    openCreate()
    expect([form.ready, form.loadErrorMessage]).toEqual([false, null])
    await vi.waitFor(() => expect(form.ready).toBe(true))
    expect(form.productOptions).toEqual([
      { value: '', label: '상품을 골라 주세요' },
      { value: 'COFFEE-01', label: '아메리카노 (재고 90개)' },
    ])
  })

  it('고를 상품이 없으면 먼저 등록하라고 알린다', async () => {
    const { openCreate, form } = setup({ products: [] })
    openCreate()
    await vi.waitFor(() => expect(form.ready).toBe(true))
    expect(form.productOptions).toEqual([{ value: '', label: '등록한 상품이 없어요' }])
  })

  it('수정하는 이벤트의 상품이 삭제됐어도 무엇이었는지 보여 준다', async () => {
    const { openEdit, form } = setup({ products: [{ ...COFFEE, code: 'CAKE-01', name: '케이크' }] })
    openEdit(EVENT)
    await vi.waitFor(() => expect(form.ready).toBe(true))
    expect(form.productOptions.at(-1)).toEqual({ value: 'COFFEE-01', label: 'COFFEE-01 (삭제한 상품)' })
  })

  it('상품을 불러오지 못하면 폼 대신 이유를 보여 주고 다시 불러올 수 있다', async () => {
    const { openCreate, form } = setup()
    server.use(http.get('*/api/v1/products', () => fail(403, 'FORBIDDEN')))
    openCreate()
    await vi.waitFor(() => expect(form.loadErrorMessage).toContain('관리자 권한이 없어요'))
    expect(form.ready).toBe(false)
    server.use(http.get('*/api/v1/products', () => pageOf([COFFEE])))
    form.retryLoad()
    await vi.waitFor(() => expect(form.ready).toBe(true))
  })
})

describe('useAdminEvents 변경', () => {
  it('등록하면 한국 시각으로 보내고, 알린 뒤 목록을 다시 불러온다', async () => {
    const { list, openCreate, form, editor, notice, calls, writes } = setup()
    await vi.waitFor(() => expect(list.items).toHaveLength(1))
    openCreate()
    await vi.waitFor(() => expect(form.ready).toBe(true))
    editor.values = FORM
    await editor.submit()
    expect(writes).toEqual([['POST', '/api/v1/events', BODY]])
    expect([editor.mode, notice.value]).toEqual([null, '이벤트를 등록했어요.'])
    await vi.waitFor(() => expect(calls.list).toBe(2))
  })

  it('수정은 지금 값을 다시 조회해서 채운다', async () => {
    const { openEdit, form, editor, notice, writes } = setup()
    openEdit(EVENT)
    await vi.waitFor(() => expect(form.ready).toBe(true))
    expect(editor.values).toEqual({ ...FORM, price: '1000' })
    editor.values = { ...editor.values, stock: '20' }
    await editor.submit()
    expect(writes).toEqual([['PUT', '/api/v1/events/e1', { ...BODY, stock: 20 }]])
    expect(notice.value).toBe('이벤트를 수정했어요.')
  })

  it('상세를 보다가 수정하면, 상세를 열 때 받은 값이 아니라 다시 조회한 값으로 채운다', async () => {
    const { openDetail, detail, openEdit, form, editor } = setup()
    openDetail(EVENT)
    await vi.waitFor(() => expect(detail.event).not.toBeNull())
    server.use(http.get('*/api/v1/events/:eventId', () => ok({ ...DETAIL_RESPONSE, totalStock: 30 })))
    openEdit(EVENT)
    await vi.waitFor(() => expect(form.ready).toBe(true))
    expect(editor.values.stock).toBe('30')
  })

  it('실패해도 서버에는 반영됐을 수 있어서 목록을 다시 불러온다', async () => {
    const { list, openCreate, form, editor, calls } = setup()
    server.use(http.post('*/api/v1/events', () => fail(500, 'INTERNAL_ERROR')))
    await vi.waitFor(() => expect(list.items).toHaveLength(1))
    openCreate()
    await vi.waitFor(() => expect(form.ready).toBe(true))
    editor.values = FORM
    await editor.submit()
    expect([editor.mode, editor.errorMessage]).toEqual(['create', '처리하지 못했어요. 잠시 후 다시 시도해 주세요.'])
    await vi.waitFor(() => expect(calls.list).toBe(2))
  })

  it('삭제하면 열어 둔 상세나 수정 폼도 닫는다', async () => {
    const { openDetail, detail, askRemove, remove, notice, writes } = setup()
    openDetail(EVENT)
    askRemove(EVENT)
    expect(writes).toEqual([])
    await remove.submit()
    expect(writes).toEqual([['DELETE', '/api/v1/events/e1', null]])
    expect([detail.id, remove.open, notice.value]).toEqual([null, false, '이벤트를 삭제했어요.'])
  })

  it('그사이 시작한 이벤트면 지우지 못한 이유를 확인 창에 보여 준다', async () => {
    const { askRemove, remove, notice } = setup()
    server.use(http.delete('*/api/v1/events/:eventId', () => fail(409, 'EVENT_ALREADY_STARTED')))
    askRemove(EVENT)
    await remove.submit()
    expect([remove.open, notice.value]).toEqual([true, null])
    expect(remove.errorMessage).toContain('이미 시작한 이벤트')
  })
})
