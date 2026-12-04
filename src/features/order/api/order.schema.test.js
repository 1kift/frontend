import { describe, expect, it } from 'vitest'
import { createdOrderSchema } from './order.schema'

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
