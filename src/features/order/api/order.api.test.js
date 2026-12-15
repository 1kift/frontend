import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { MOCK_EVENT_ID } from '@/mocks/handlers/order'
import { server } from '@/mocks/server'
import { createOrder } from './order.api'

const ORDER = { eventId: '3f2b8c1e-5a47-4d09-9b6e-7c1d2e3f4a5b' }

describe('createOrder (POST /api/v1/orders)', () => {
  it('보내는 값은 정확히 { eventId } UUID 하나다 (상품과 금액은 서버가 정한다)', async () => {
    let body
    server.use(
      http.post('*/api/v1/orders', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ success: true, data: { orderNo: 'order-1' } }, { status: 201 })
      }),
    )
    await createOrder({ ...ORDER, productId: 1, price: 1 })
    expect(body).toEqual(ORDER)
  })

  it('가짜 응답: 백엔드처럼 마감 시각에 오프셋이 없어서 쓰지 않는다', async () => {
    const order = await createOrder(ORDER)
    expect(order.orderNo).toMatch(/^order-mock-/)
    expect(order.expiresAt).toBeNull()
  })

  it('가짜 응답: eventId가 UUID가 아니면 400', async () => {
    await expect(createOrder({ eventId: 1 })).rejects.toMatchObject({ status: 400 })
    await expect(createOrder({ eventId: 'abc' })).rejects.toMatchObject({ status: 400 })
  })

  it.each([
    ['NOT_FOUND', 404, 'EVENT_NOT_FOUND'],
    ['NOT_OPEN', 409, 'EVENT_NOT_OPEN'],
    ['SOLD_OUT', 409, 'OUT_OF_STOCK'],
    ['BUSY', 503, 'ORDER_LOCK_TIMEOUT'],
  ])('가짜 응답: MOCK_EVENT_ID.%s는 %i %s', async (key, status, code) => {
    await expect(createOrder({ eventId: MOCK_EVENT_ID[key] })).rejects.toMatchObject({ status, code })
  })
})
