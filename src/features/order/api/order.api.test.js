import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MOCK_ORDER_EVENT_ID } from '@/mocks/handlers/order'
import { server } from '@/mocks/server'
import { createOrder } from './order.api'

const EVENT_ID = '7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b'

afterEach(() => {
  vi.useRealTimers()
})

describe('createOrder (POST /api/v1/orders)', () => {
  it('보내는 값은 정확히 { eventId }다 (금액·상품은 서버가 정한다)', async () => {
    let body
    server.use(
      http.post('*/api/v1/orders', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ success: true, data: { orderNo: 'order-1' } }, { status: 201 })
      }),
    )
    await createOrder({ eventId: EVENT_ID })
    expect(body).toEqual({ eventId: EVENT_ID })
  })

  it('가짜 응답: 주문 번호와 결제 마감 시각(서버 기준 지금 + 1분)을 돌려준다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.UTC(2026, 11, 4, 3, 0, 0))
    const order = await createOrder({ eventId: EVENT_ID })
    expect(order.orderNo).toMatch(/^order-mock-/)
    expect(order.expiresAt).toBe(Date.UTC(2026, 11, 4, 3, 1, 0))
  })

  it('가짜 응답: expiredAt 없이 답하면 expiresAt은 null', async () => {
    const order = await createOrder({ eventId: MOCK_ORDER_EVENT_ID.NO_EXPIRY })
    expect(order.expiresAt).toBeNull()
  })

  it('가짜 응답: 없는 이벤트는 404 EVENT_NOT_FOUND, 살 수 없으면 409 CONFLICT', async () => {
    await expect(createOrder({ eventId: MOCK_ORDER_EVENT_ID.NOT_FOUND })).rejects.toMatchObject({
      status: 404,
      code: 'EVENT_NOT_FOUND',
    })
    await expect(createOrder({ eventId: MOCK_ORDER_EVENT_ID.CONFLICT })).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
    })
  })
})
