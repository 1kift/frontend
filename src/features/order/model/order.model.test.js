import { describe, expect, it } from 'vitest'
import {
  CHECKOUT_PHASE,
  getCheckoutPhase,
  getExpiresAt,
  getRemainingMs,
  ORDER_EXPIRE_MS,
  parseExpiresAt,
} from './order.model'

describe('order.model', () => {
  it('결제 마감은 주문 시각 + 1분', () => {
    expect(ORDER_EXPIRE_MS).toBe(60_000)
    expect(getExpiresAt(1_000)).toBe(61_000)
  })

  it('expiresAt 쿼리는 숫자 문자열만 받는다', () => {
    expect(parseExpiresAt('1700000000000')).toBe(1_700_000_000_000)
    expect(parseExpiresAt(['123', '456'])).toBe(123)
    expect(parseExpiresAt(undefined)).toBeNull()
    expect(parseExpiresAt('abc')).toBeNull()
    expect(parseExpiresAt('-5')).toBeNull()
  })

  it('남은 시간은 0 아래로 내려가지 않고, 마감을 모르면 null', () => {
    expect(getRemainingMs(61_000, 1_000)).toBe(60_000)
    expect(getRemainingMs(61_000, 70_000)).toBe(0)
    expect(getRemainingMs(null, 1_000)).toBeNull()
  })

  it('단계: 마감 전 READY, 결제창 여는 중 PAYING, 마감 후 EXPIRED', () => {
    expect(getCheckoutPhase({ expiresAt: 61_000, now: 1_000, paying: false })).toBe(CHECKOUT_PHASE.READY)
    expect(getCheckoutPhase({ expiresAt: 61_000, now: 1_000, paying: true })).toBe(CHECKOUT_PHASE.PAYING)
    expect(getCheckoutPhase({ expiresAt: 61_000, now: 61_000, paying: true })).toBe(CHECKOUT_PHASE.EXPIRED)
    expect(getCheckoutPhase({ expiresAt: null, now: 99_999, paying: false })).toBe(CHECKOUT_PHASE.READY)
  })
})
