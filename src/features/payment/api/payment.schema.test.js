import { describe, expect, it } from 'vitest'
import { preparedPaymentSchema } from './payment.schema'

const raw = {
  paymentId: 'pay_1',
  orderName: '아메리카노 Tall',
  totalAmount: 1000,
  currency: 'KRW',
  payment: 'CARD',
  storeId: 'store-1',
  channelKey: 'channel-1',
}

describe('preparedPaymentSchema', () => {
  it('백엔드 응답을 결제 준비 정보로 바꾼다 (payment → payMethod)', () => {
    expect(preparedPaymentSchema.parse(raw)).toEqual({
      paymentId: 'pay_1',
      orderName: '아메리카노 Tall',
      totalAmount: 1000,
      currency: 'KRW',
      payMethod: 'CARD',
      storeId: 'store-1',
      channelKey: 'channel-1',
    })
  })

  it('금액이 숫자가 아니거나 통화가 다르면 거부한다', () => {
    expect(preparedPaymentSchema.safeParse({ ...raw, totalAmount: '1000' }).success).toBe(false)
    expect(preparedPaymentSchema.safeParse({ ...raw, currency: 'USD' }).success).toBe(false)
  })
})
