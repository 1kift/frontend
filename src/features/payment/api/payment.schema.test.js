import { describe, expect, it } from 'vitest'
import { paymentCompletionSchema, preparedPaymentSchema } from './payment.schema'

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
      customer: null,
    })
  })

  it('구매자 정보(buyer)가 오면 PortOne 이름(customer)으로 바꾼다 (API 협의 14)', () => {
    const buyer = { name: '홍길동', phone: '01000000000', email: 'buyer@example.com' }
    expect(preparedPaymentSchema.parse({ ...raw, buyer }).customer).toEqual({
      fullName: '홍길동',
      phoneNumber: '01000000000',
      email: 'buyer@example.com',
    })
  })

  it('구매자 정보의 이름·휴대폰·이메일 중 하나라도 비어 있으면 거부한다 (KG이니시스는 셋 다 필수)', () => {
    const buyer = { name: '홍길동', phone: '01000000000', email: 'buyer@example.com' }
    expect(preparedPaymentSchema.safeParse({ ...raw, buyer: { ...buyer, name: '' } }).success).toBe(false)
    expect(preparedPaymentSchema.safeParse({ ...raw, buyer: { ...buyer, phone: null } }).success).toBe(false)
    expect(preparedPaymentSchema.safeParse({ ...raw, buyer: { ...buyer, email: undefined } }).success).toBe(false)
  })

  it('금액이 숫자가 아니거나 통화가 다르면 거부한다', () => {
    expect(preparedPaymentSchema.safeParse({ ...raw, totalAmount: '1000' }).success).toBe(false)
    expect(preparedPaymentSchema.safeParse({ ...raw, currency: 'USD' }).success).toBe(false)
  })
})

describe('paymentCompletionSchema (POST /payments/complete 응답 → 결제 확인 결과)', () => {
  const completion = { paymentId: 'pay_1', orderNo: 'order-1', status: 'PAID', expiredAt: '2026-12-04T12:01:00+09:00' }

  it('결제 확인 결과로 바꾼다 (expiredAt → expiresAt epoch ms)', () => {
    expect(paymentCompletionSchema.parse(completion)).toEqual({
      paymentId: 'pay_1',
      orderNo: 'order-1',
      status: 'PAID',
      expiresAt: Date.UTC(2026, 11, 4, 3, 1, 0),
    })
  })

  it('expiredAt이 없거나 오프셋이 없으면 null', () => {
    expect(paymentCompletionSchema.parse({ ...completion, expiredAt: undefined }).expiresAt).toBeNull()
    expect(paymentCompletionSchema.parse({ ...completion, expiredAt: '2026-12-04T12:01:00' }).expiresAt).toBeNull()
  })

  it('모르는 상태는 거부한다 (결제 완료를 추측하지 않는다)', () => {
    expect(paymentCompletionSchema.safeParse({ ...completion, status: 'CANCELLED' }).success).toBe(false)
    expect(paymentCompletionSchema.safeParse({ ...completion, status: 'paid' }).success).toBe(false)
  })
})
