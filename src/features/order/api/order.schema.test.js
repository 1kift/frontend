import { describe, expect, it } from 'vitest'
import { ORDER_STATUS } from '../model/order.model'
import { createdOrderSchema, orderCheckoutSchema, orderPageSchema } from './order.schema'

describe('orderPageSchema (GET /orders 응답 → 내 주문 한 페이지)', () => {
  // 지금 백엔드 OrderSummaryResponse 그대로
  const ITEM = {
    orderNo: 'order-1',
    productName: '아메리카노',
    quantity: 1,
    totalPrice: 1000,
    displayStatus: 'PAID',
    payable: false,
    orderedAt: '2026-12-04T12:00:00.123456',
    expiredAt: '2026-12-04T12:01:00.123456',
  }
  const toPage = (item) => ({ content: [item], page: 0, size: 10, totalElements: 1, totalPages: 1, hasNext: false })

  it('화면이 쓰는 값만 남긴다. 서버 시각이 없어서 믿을 수 없는 결제 마감 시각은 내보내지 않는다', () => {
    expect(orderPageSchema.parse(toPage(ITEM))).toEqual({
      items: [
        {
          orderNo: 'order-1',
          productName: '아메리카노',
          quantity: 1,
          totalAmount: 1000,
          status: ORDER_STATUS.PAID,
          payable: false,
          orderedAt: Date.UTC(2026, 11, 4, 3, 0, 0, 123),
        },
      ],
      page: 0,
      hasNext: false,
    })
  })

  it('상품을 찾지 못한 주문(productName null)도 받는다', () => {
    expect(orderPageSchema.parse(toPage({ ...ITEM, productName: null })).items[0].productName).toBeNull()
  })

  it('모르는 상태면 추측하지 않고 실패한다', () => {
    expect(orderPageSchema.safeParse(toPage({ ...ITEM, displayStatus: 'SHIPPED' })).success).toBe(false)
  })
})

describe('createdOrderSchema (POST /orders 응답 → 주문)', () => {
  it('오프셋이 붙은 expiredAt을 epoch ms로 바꾼다', () => {
    const order = createdOrderSchema.parse({ orderNo: 'order-1', expiredAt: '2026-12-04T12:01:00+09:00' })
    expect(order).toEqual({ orderNo: 'order-1', expiresAt: Date.UTC(2026, 11, 4, 3, 1, 0) })
  })

  it('Z(UTC)로 끝나는 expiredAt도 받는다', () => {
    const order = createdOrderSchema.parse({ orderNo: 'order-1', expiredAt: '2026-12-04T03:01:00.500Z' })
    expect(order.expiresAt).toBe(Date.UTC(2026, 11, 4, 3, 1, 0, 500))
  })

  it('오프셋이 없는 시각은 믿지 않고 null로 둔다 (서버 타임존을 알 수 없다)', () => {
    const order = createdOrderSchema.parse({ orderNo: 'order-1', expiredAt: '2026-12-04T12:01:00' })
    expect(order.expiresAt).toBeNull()
  })

  it('expiredAt이 없거나 모양이 달라도 실패하지 않는다 (주문은 이미 만들어졌다)', () => {
    expect(createdOrderSchema.parse({ orderNo: 'order-1' }).expiresAt).toBeNull()
    expect(createdOrderSchema.parse({ orderNo: 'order-1', expiredAt: 'abc' }).expiresAt).toBeNull()
    expect(createdOrderSchema.parse({ orderNo: 'order-1', expiredAt: 123 }).expiresAt).toBeNull()
  })

  it('orderNo는 꼭 있어야 한다', () => {
    expect(() => createdOrderSchema.parse({ expiredAt: '2026-12-04T12:01:00+09:00' })).toThrow()
    expect(() => createdOrderSchema.parse({ orderNo: '' })).toThrow()
  })
})

describe('orderCheckoutSchema (GET /orders/{orderNo}/checkout 응답 → 결제 전 확인)', () => {
  // 지금 백엔드 OrderCheckoutResponse 그대로
  const RESPONSE = {
    orderNo: 'order-1',
    orderedAt: '2026-12-04T12:00:00',
    productName: '아메리카노',
    unitPrice: 1000,
    quantity: 1,
    totalPrice: 1000,
    displayStatus: 'AWAITING_PAYMENT',
    payable: true,
    expiredAt: '2026-12-04T12:01:00',
    serverTime: '2026-12-04T12:00:15.123456',
    pendingPaymentId: null,
    buyer: { name: '홍길동', phone: '010-****-0000', email: 'buyer@example.com' },
  }

  it('화면이 쓰는 값만 남기고, 타임존 없는 시각은 한국 시간으로 읽는다', () => {
    expect(orderCheckoutSchema.parse(RESPONSE)).toEqual({
      orderNo: 'order-1',
      productName: '아메리카노',
      totalAmount: 1000,
      status: ORDER_STATUS.AWAITING_PAYMENT,
      payable: true,
      expiresAt: Date.UTC(2026, 11, 4, 3, 1, 0),
      serverTime: Date.UTC(2026, 11, 4, 3, 0, 15, 123),
      pendingPaymentId: null,
    })
  })

  it('백엔드가 오프셋을 붙이기 시작하면 그 오프셋을 따른다 (협의 5)', () => {
    const checkout = orderCheckoutSchema.parse({
      ...RESPONSE,
      expiredAt: '2026-12-04T03:01:00Z',
      serverTime: '2026-12-04T12:00:15+09:00',
    })
    expect(checkout.expiresAt).toBe(Date.UTC(2026, 11, 4, 3, 1, 0))
    expect(checkout.serverTime).toBe(Date.UTC(2026, 11, 4, 3, 0, 15))
  })

  it('상품을 찾지 못한 주문(productName null)도 받는다', () => {
    expect(orderCheckoutSchema.parse({ ...RESPONSE, productName: null }).productName).toBeNull()
  })

  it.each([
    ['모르는 상태', { displayStatus: 'SHIPPED' }],
    ['시각이 아닌 마감', { expiredAt: 'abc' }],
    ['서버 시각 없음', { serverTime: undefined }],
    ['결제 가능 여부 없음', { payable: undefined }],
  ])('%s이면 추측하지 않고 실패한다', (_, patch) => {
    expect(orderCheckoutSchema.safeParse({ ...RESPONSE, ...patch }).success).toBe(false)
  })
})
