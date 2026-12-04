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
  const completion = { paymentId: 'pay_1', orderNo: 'order-1', status: 'PAID' }

  it('백엔드 응답 { paymentId, orderNo, status }를 그대로 받는다', () => {
    expect(paymentCompletionSchema.parse(completion)).toEqual(completion)
    expect(paymentCompletionSchema.parse({ ...completion, status: 'READY' }).status).toBe('READY')
  })

  it('서버가 환불한 결제(CANCELLED)를 받는다', () => {
    expect(paymentCompletionSchema.parse({ ...completion, status: 'CANCELLED' }).status).toBe('CANCELLED')
  })

  it('모르는 상태는 거부한다 (결제 완료를 추측하지 않는다)', () => {
    expect(paymentCompletionSchema.safeParse({ ...completion, status: 'REFUNDED' }).success).toBe(false)
    expect(paymentCompletionSchema.safeParse({ ...completion, status: 'paid' }).success).toBe(false)
  })
})
