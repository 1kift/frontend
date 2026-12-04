import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/mocks/server'
import { createOrder } from './order.api'

const ORDER = { eventId: 1, productId: 1 }

describe('createOrder (POST /api/v1/orders)', () => {
  it('보내는 값은 정확히 { eventId, productId } 숫자다 (금액은 서버가 정한다)', async () => {
    let body
    server.use(
      http.post('*/api/v1/orders', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ success: true, data: { orderNo: 'order-1' } }, { status: 201 })
      }),
    )
    await createOrder(ORDER)
    expect(body).toEqual({ eventId: 1, productId: 1 })
  })

  it('가짜 응답: 백엔드처럼 주문 번호만 돌려준다 (결제 마감 시각은 모름)', async () => {
    const order = await createOrder(ORDER)
    expect(order.orderNo).toMatch(/^order-mock-/)
    expect(order.expiresAt).toBeNull()
  })

  it('가짜 응답: 백엔드처럼 ID가 양의 정수가 아니면 400 INVALID_INPUT', async () => {
    await expect(createOrder({ eventId: 0, productId: 1 })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_INPUT',
    })
    await expect(createOrder({ eventId: 1, productId: 1.5 })).rejects.toMatchObject({ status: 400 })
  })
})
