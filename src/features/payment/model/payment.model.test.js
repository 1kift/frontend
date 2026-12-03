import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api/errors'
import { preparePaymentErrorMessage, toPortOneRequest } from './payment.model'

const prepared = {
  paymentId: 'pay_1',
  orderName: '아메리카노 Tall',
  totalAmount: 1000,
  currency: 'KRW',
  payMethod: 'CARD',
  storeId: 'store-1',
  channelKey: 'channel-1',
}

describe('toPortOneRequest', () => {
  it('서버가 준 값을 그대로 PortOne 인자로 옮긴다', () => {
    expect(toPortOneRequest(prepared, { redirectUrl: 'https://kift.test/payments/result' })).toEqual({
      storeId: 'store-1',
      channelKey: 'channel-1',
      paymentId: 'pay_1',
      orderName: '아메리카노 Tall',
      totalAmount: 1000,
      currency: 'KRW',
      payMethod: 'CARD',
      redirectUrl: 'https://kift.test/payments/result',
    })
  })
})

describe('preparePaymentErrorMessage', () => {
  it('HTTP 상태와 code로만 문구를 고른다', () => {
    expect(preparePaymentErrorMessage(new ApiError({ code: 'CONFLICT', status: 409 }))).toContain('결제 시간이 지났거나')
    expect(preparePaymentErrorMessage(new ApiError({ code: 'NOT_FOUND', status: 404 }))).toBe('주문을 찾을 수 없어요.')
    expect(preparePaymentErrorMessage(new ApiError({ code: 'NETWORK_ERROR', status: 0 }))).toBe(
      '네트워크 연결을 확인해 주세요.',
    )
    expect(preparePaymentErrorMessage(new Error('x'))).toBe('결제 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
  })
})
