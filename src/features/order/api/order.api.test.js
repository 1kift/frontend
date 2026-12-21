import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_EVENT_ID, MOCK_ORDER_NO } from '@/mocks/handlers/order'
import { server } from '@/mocks/server'
import { ORDER_STATUS } from '../model/order.model'
import { createOrder, getOrderCheckout, getOrders } from './order.api'

const ORDER = { eventId: '3f2b8c1e-5a47-4d09-9b6e-7c1d2e3f4a5b' }
/** 아직 주문하지 않은 이벤트. 한 이벤트에는 한 번만 주문할 수 있다. */
const newOrder = () => ({ eventId: crypto.randomUUID() })

describe('getOrders (GET /api/v1/orders)', () => {
  it('페이지 번호와 크기를 보낸다', async () => {
    let params
    server.use(
      http.get('*/api/v1/orders', ({ request }) => {
        params = Object.fromEntries(new URL(request.url).searchParams)
        return HttpResponse.json({ success: true, data: { content: [], page: 2, hasNext: false } })
      }),
    )
    expect(await getOrders({ page: 2 })).toEqual({ items: [], page: 2, hasNext: false })
    expect(params).toEqual({ page: '2', size: '10' })
  })

  it('가짜 응답: 방금 만든 주문이 맨 위에 결제 대기로 있고, 끝난 주문 상태도 모두 볼 수 있다', async () => {
    const { orderNo } = await createOrder(newOrder())
    const { items } = await getOrders()
    expect(items[0]).toMatchObject({ orderNo, status: ORDER_STATUS.AWAITING_PAYMENT, payable: true })
    expect(items.map((order) => order.status)).toEqual(expect.arrayContaining(['PAID', 'EXPIRED', 'REFUNDED']))
  })
})

describe('createOrder (POST /api/v1/orders)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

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
    const order = await createOrder(newOrder())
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

  it('이미 주문한 이벤트면(409) 실패에 기존 주문을 담는다. 결제 기한은 서버 시각이 없어서 내보내지 않는다', async () => {
    server.use(
      http.post('*/api/v1/orders', () =>
        HttpResponse.json(
          {
            success: false,
            data: {
              orderNo: 'order-1',
              displayStatus: 'AWAITING_PAYMENT',
              payable: true,
              expiredAt: '2026-12-20T12:01:00.123',
            },
            error: { code: 'ALREADY_ORDERED', message: '결제를 기다리는 주문이 있습니다.' },
          },
          { status: 409 },
        ),
      ),
    )
    const error = await createOrder(ORDER).catch((e) => e)
    expect(error).toMatchObject({ status: 409, code: 'ALREADY_ORDERED' })
    expect(error.data).toEqual({ orderNo: 'order-1', status: ORDER_STATUS.AWAITING_PAYMENT, payable: true })
  })

  it('가짜 응답: 같은 이벤트에 다시 주문하면 처음 주문을 알려 주고, 기한이 지나면 새로 주문할 수 있다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const order = newOrder()
    const { orderNo } = await createOrder(order)
    await expect(createOrder(order)).rejects.toMatchObject({
      code: 'ALREADY_ORDERED',
      data: { orderNo, status: ORDER_STATUS.AWAITING_PAYMENT, payable: true },
    })
    vi.setSystemTime(Date.now() + 60_000)
    expect((await createOrder(order)).orderNo).not.toBe(orderNo)
  })

  it.each([
    ['PAID', ORDER_STATUS.PAID],
    ['EXPIRING', ORDER_STATUS.EXPIRED],
  ])('가짜 응답: MOCK_EVENT_ID.%s는 결제할 수 없는 기존 주문(%s)이 있다', async (key, status) => {
    await expect(createOrder({ eventId: MOCK_EVENT_ID[key] })).rejects.toMatchObject({
      code: 'ALREADY_ORDERED',
      data: { status, payable: false },
    })
  })
})

describe('getOrderCheckout (GET /api/v1/orders/{orderNo}/checkout)', () => {
  const NOW = Date.UTC(2026, 11, 4, 3, 0, 0)

  beforeEach(() => {
    // 시계만 멈춘다. 타이머까지 멈추면 요청이 끝나지 않는다.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function respondWith(data) {
    server.use(
      http.get('*/api/v1/orders/:orderNo/checkout', ({ params }) =>
        HttpResponse.json({
          success: true,
          data: {
            orderNo: params.orderNo,
            productName: '아메리카노',
            totalPrice: 1000,
            displayStatus: 'AWAITING_PAYMENT',
            payable: true,
            expiredAt: '2026-12-04T12:01:00',
            serverTime: '2026-12-04T12:00:15',
            pendingPaymentId: null,
            ...data,
          },
        }),
      ),
    )
  }

  it('마감 시각은 서버가 알려 준 남은 시간(45초)을 지금에 더한 값이다. 서버 시각은 내보내지 않는다', async () => {
    respondWith({})
    const checkout = await getOrderCheckout('order-1')
    expect(checkout.expiresAt).toBe(NOW + 45_000)
    expect(checkout).not.toHaveProperty('serverTime')
  })

  it('기기 시계가 틀려도 남은 시간은 같다', async () => {
    vi.setSystemTime(NOW + 10 * 60_000)
    respondWith({})
    expect((await getOrderCheckout('order-1')).expiresAt).toBe(NOW + 10 * 60_000 + 45_000)
  })

  it('서버 타임존이 한국이 아니어도(UTC) 남은 시간은 같다 (협의 5)', async () => {
    respondWith({ expiredAt: '2026-12-04T03:01:00', serverTime: '2026-12-04T03:00:15' })
    expect((await getOrderCheckout('order-1')).expiresAt).toBe(NOW + 45_000)
  })

  it('주문 번호를 주소에 안전하게 넣는다', async () => {
    respondWith({})
    expect((await getOrderCheckout('a/b?c')).orderNo).toBe('a/b?c')
  })

  it('가짜 응답: 방금 만든 주문은 1분 동안 결제할 수 있고, 지나면 만료다', async () => {
    const { orderNo } = await createOrder(newOrder())
    vi.setSystemTime(NOW + 20_000)
    expect(await getOrderCheckout(orderNo)).toMatchObject({
      orderNo,
      status: ORDER_STATUS.AWAITING_PAYMENT,
      payable: true,
      expiresAt: NOW + 60_000,
    })
    vi.setSystemTime(NOW + 60_000)
    expect(await getOrderCheckout(orderNo)).toMatchObject({ status: ORDER_STATUS.EXPIRED, payable: false })
  })

  it.each([
    ['EXPIRED', { status: 'EXPIRED', payable: false, pendingPaymentId: null }],
    ['PAID', { status: 'PAID', payable: false, pendingPaymentId: null }],
    ['REFUNDED', { status: 'REFUNDED', payable: false, pendingPaymentId: null }],
    ['PENDING_PAYMENT', { status: 'AWAITING_PAYMENT', payable: true, pendingPaymentId: expect.any(String) }],
  ])('가짜 응답: MOCK_ORDER_NO.%s', async (key, expected) => {
    expect(await getOrderCheckout(MOCK_ORDER_NO[key])).toMatchObject(expected)
  })

  it('가짜 응답: 없는 주문은 404 ORDER_NOT_FOUND', async () => {
    await expect(getOrderCheckout(MOCK_ORDER_NO.NOT_FOUND)).rejects.toMatchObject({
      status: 404,
      code: 'ORDER_NOT_FOUND',
    })
  })
})
