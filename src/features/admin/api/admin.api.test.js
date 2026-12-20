import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/mocks/server'
import * as api from './admin.api'

const emptyPage = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, hasNext: false }

/** 보낸 요청을 { method, url, body }로 기록하고 data로 답한다 */
function record(data = null) {
  const requests = []
  server.use(
    http.all('*/api/v1/*', async ({ request }) => {
      const { pathname, searchParams } = new URL(request.url)
      const text = await request.text()
      requests.push({
        method: request.method,
        path: pathname,
        query: Object.fromEntries(searchParams),
        body: text ? JSON.parse(text) : undefined,
      })
      return HttpResponse.json({ success: true, data: typeof data === 'function' ? data(searchParams) : data })
    }),
  )
  return requests
}

describe('상품 API', () => {
  it('검색어와 삭제한 상품 포함 여부, 페이지를 보낸다. 검색어가 없으면 빼고 보낸다', async () => {
    const requests = record(emptyPage)
    await api.getProducts({ keyword: '커피 & 케이크', includeDeleted: true, page: 2 })
    await api.getProducts({ keyword: '', includeDeleted: false })
    expect(requests).toMatchObject([
      { method: 'GET', path: '/api/v1/products', query: { keyword: '커피 & 케이크', includeDeleted: 'true', page: '2' } },
      { method: 'GET', path: '/api/v1/products', query: { includeDeleted: 'false', page: '0' } },
    ])
    expect(requests[1].query).not.toHaveProperty('keyword')
  })

  it('이벤트에 쓸 상품은 모든 페이지를 모은다', async () => {
    const product = (code) => ({ code, name: code, price: 0, stock: 0, deleted: false })
    const pages = [['A', 'B'], ['C']]
    const requests = record((query) => {
      const page = Number(query.get('page'))
      return { content: pages[page].map(product), page, hasNext: page < pages.length - 1 }
    })
    expect((await api.getAllProducts()).map((item) => item.code)).toEqual(['A', 'B', 'C'])
    expect(requests).toHaveLength(2)
    expect(requests[0].query).toMatchObject({ includeDeleted: 'false', size: '100' })
  })

  it('등록, 수정, 삭제, 복구를 보낸다. 수정에는 바꿀 수 없는 코드를 넣지 않는다', async () => {
    const requests = record()
    const product = { code: 'COFFEE-01', name: '아메리카노', price: 5000, stock: 90 }
    await api.createProduct(product)
    await api.updateProduct(product)
    await api.deleteProduct('COFFEE-01')
    await api.restoreProduct('COFFEE-01')
    expect(requests.map(({ method, path, body }) => [method, path, body])).toEqual([
      ['POST', '/api/v1/products', product],
      ['PUT', '/api/v1/products/COFFEE-01', { name: '아메리카노', price: 5000, stock: 90 }],
      ['DELETE', '/api/v1/products/COFFEE-01', undefined],
      ['POST', '/api/v1/products/COFFEE-01/restore', undefined],
    ])
  })
})

describe('이벤트 API', () => {
  it('epoch ms를 타임존 없는 한국 시각으로 바꿔 보낸다', async () => {
    const requests = record()
    const event = {
      productCode: 'COFFEE-01',
      price: 1000,
      stock: 10,
      openAt: Date.parse('2026-12-04T23:30:00+09:00'),
      closeAt: Date.parse('2026-12-05T00:30:00+09:00'),
    }
    const body = { ...event, openAt: '2026-12-04T23:30:00', closeAt: '2026-12-05T00:30:00' }
    await api.createEvent(event)
    await api.updateEvent({ eventId: 'event-1', ...event })
    await api.deleteEvent('event-1')
    expect(requests.map((request) => [request.method, request.path, request.body])).toEqual([
      ['POST', '/api/v1/events', body],
      ['PUT', '/api/v1/events/event-1', body],
      ['DELETE', '/api/v1/events/event-1', undefined],
    ])
  })
})

describe('회원 API', () => {
  it('이름과 탈퇴 여부로 거른다. 탈퇴 여부가 null이면 전체라서 빼고 보낸다', async () => {
    const requests = record(emptyPage)
    await api.getMembers({ name: '길동', withdrawn: false, page: 1 })
    await api.getMembers({ name: '', withdrawn: null })
    expect(requests[0]).toMatchObject({ path: '/api/v1/users', query: { name: '길동', withdrawn: 'false', page: '1' } })
    expect(requests[1].query).not.toHaveProperty('name')
    expect(requests[1].query).not.toHaveProperty('withdrawn')
  })
})

describe('채팅 API', () => {
  it('숨김, 경고, 정지, 제재 해제를 보낸다', async () => {
    const requests = record()
    await api.hideChat('chat-1')
    await api.warnChat({ chatId: 'chat-1', reason: 'SPAM' })
    await api.banChat({ chatId: 'chat-1', reason: 'ABUSE' })
    await api.revokeSanction('7')
    expect(requests.map(({ method, path, body }) => [method, path, body])).toEqual([
      ['POST', '/api/v1/admin/chats/messages/chat-1/hide', undefined],
      ['POST', '/api/v1/admin/chats/messages/chat-1/warnings', { reason: 'SPAM' }],
      ['POST', '/api/v1/admin/chats/messages/chat-1/bans', { reason: 'ABUSE' }],
      ['POST', '/api/v1/admin/chats/sanctions/7/revoke', undefined],
    ])
  })
})

describe('가짜 응답 (docs/API.md와 같은 모양)', () => {
  const code = 'MOCK-TEST'
  const openAt = Date.parse('2099-01-01T12:00:00+09:00')
  const event = { productCode: code, price: 1000, stock: 3, openAt, closeAt: openAt + 60_000 }

  it('상품을 등록하면 조회되고, 삭제하면 목록에서 빠졌다가 복구하면 돌아온다', async () => {
    const codes = async (includeDeleted) =>
      (await api.getProducts({ keyword: code, includeDeleted })).items.map((item) => [item.code, item.deleted])
    await api.createProduct({ code, name: '테스트', price: 5000, stock: 5 })
    expect(await api.getProduct(code)).toEqual({ code, name: '테스트', price: 5000, stock: 5, deleted: false })
    await expect(api.createProduct({ code, name: '중복', price: 0, stock: 0 })).rejects.toMatchObject({
      status: 409,
      code: 'DUPLICATE_PRODUCT_CODE',
    })
    await api.deleteProduct(code)
    expect(await codes(false)).toEqual([])
    expect(await codes(true)).toEqual([[code, true]])
    await api.restoreProduct(code)
    expect(await codes(false)).toEqual([[code, false]])
    await expect(api.restoreProduct(code)).rejects.toMatchObject({ status: 409, code: 'PRODUCT_NOT_DELETED' })
  })

  it('입력이 규칙에 맞지 않으면 필드별 이유를 준다', async () => {
    await expect(api.createProduct({ code: 'lower', name: '', price: -1, stock: 0 })).rejects.toMatchObject({
      code: 'INVALID_INPUT',
      fieldErrors: { code: expect.any(String), name: expect.any(String), price: expect.any(String) },
    })
  })

  it('이벤트를 등록하면 상품 재고가 줄고, 모자라거나 기간이 거꾸로면 거절한다', async () => {
    await api.createEvent(event)
    expect((await api.getProduct(code)).stock).toBe(2)
    await expect(api.createEvent(event)).rejects.toMatchObject({ code: 'INSUFFICIENT_PRODUCT_STOCK' })
    await expect(api.createEvent({ ...event, closeAt: openAt })).rejects.toMatchObject({ code: 'INVALID_EVENT_PERIOD' })
  })

  it('이벤트 목록(event 파트)의 이벤트는 상세를 볼 수 있고, 시작한 이벤트는 수정·삭제할 수 없다', async () => {
    const { MOCK_EVENTS } = await import('@/mocks/handlers/event')
    const [closed] = MOCK_EVENTS
    const scheduled = MOCK_EVENTS.at(-1)
    expect(await api.getEvent(closed.eventId)).toMatchObject({ openAt: closed.openAt, productName: expect.any(String) })
    await expect(api.deleteEvent(closed.eventId)).rejects.toMatchObject({ code: 'EVENT_ALREADY_STARTED' })
    await api.deleteEvent(scheduled.eventId)
    await expect(api.getEvent(scheduled.eventId)).rejects.toMatchObject({ status: 404, code: 'EVENT_NOT_FOUND' })
  })

  it('회원을 이름과 탈퇴 여부로 거른다', async () => {
    const all = await api.getMembers()
    expect(all.hasNext).toBe(true)
    const withdrawn = await api.getMembers({ withdrawn: true })
    expect(withdrawn.items.length).toBeGreaterThan(0)
    expect(withdrawn.items.every((item) => item.withdrawn && item.withdrawnAt)).toBe(true)
    const [found] = (await api.getMembers({ name: '홍길동' })).items
    expect(found.name).toBe('홍길동')
  })

  it('정지를 풀고 같은 채팅으로 다시 정지하면, 성공으로 오지만 정지되지 않는다', async () => {
    const chats = await api.getRecentChats()
    const [first, second] = chats.filter((chat) => chat.nickname === '도배왕')
    expect(await api.banChat({ chatId: first.chatId, reason: 'SPAM' })).toEqual({ active: true, type: 'BAN' })
    // 이미 정지된 회원의 다른 채팅
    await expect(api.banChat({ chatId: second.chatId, reason: 'SPAM' })).rejects.toMatchObject({ code: 'CONFLICT' })

    const response = await fetch('http://api.test/api/v1/admin/chats/sanctions')
    const sanction = (await response.json()).data.content.find((item) => item.chatId === first.chatId)
    await api.revokeSanction(String(sanction.id))
    expect(await api.banChat({ chatId: first.chatId, reason: 'SPAM' })).toEqual({ active: false, type: 'BAN' })
  })

  it('채팅을 숨기면 최근 채팅에서 빠지고, 없는 채팅과 관리자 제재는 거절한다', async () => {
    const chats = await api.getRecentChats()
    const admin = chats.find((chat) => chat.role === 'ADMIN')
    await expect(api.warnChat({ chatId: admin.chatId, reason: 'SPAM' })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await api.hideChat(admin.chatId)
    expect((await api.getRecentChats()).map((chat) => chat.chatId)).not.toContain(admin.chatId)
    await expect(api.hideChat('00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})
