import { describe, expect, it } from 'vitest'
import { reactive, readonly } from 'vue'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import {
  getPaymentResultPhase,
  parsePaymentResult,
  PAYMENT_RESULT_PHASE,
  PAYMENT_STATUS,
  paymentCompletionErrorMessage,
  payMethodLabel,
  preparePaymentErrorMessage,
  toPortOneRequest,
} from './payment.model'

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

  it('서버가 준 구매자 정보를 그대로 넘기고, 없으면 customer를 넣지 않는다', () => {
    const customer = { fullName: '홍길동', phoneNumber: '01000000000', email: 'buyer@example.com' }
    expect(toPortOneRequest({ ...prepared, customer }, { redirectUrl: 'u' }).customer).toEqual(customer)
    expect(toPortOneRequest({ ...prepared, customer: null }, { redirectUrl: 'u' })).not.toHaveProperty('customer')
  })

  it('Vue 반응형 값(vue-query의 data)이 와도 결제창이 복사할 수 있는 일반 객체를 만든다', () => {
    // PortOne은 요청을 결제창(iframe)에 postMessage로 넘긴다. Proxy가 섞이면 DataCloneError로 결제창이 열리지 않는다.
    const customer = { fullName: '홍길동', phoneNumber: '01000000000', email: 'buyer@example.com' }
    const request = toPortOneRequest(readonly(reactive({ ...prepared, customer })), { redirectUrl: 'u' })
    expect(() => structuredClone(request)).not.toThrow()
    expect(request.customer).toEqual(customer)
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

describe('payMethodLabel', () => {
  it('카드 결제는 신용/체크카드로 보여 준다', () => {
    expect(payMethodLabel('CARD')).toBe('신용/체크카드')
  })

  it('모르는 결제 수단은 값을 지어내지 않고 null을 돌려준다', () => {
    expect(payMethodLabel('UNKNOWN')).toBeNull()
  })
})

describe('parsePaymentResult (결제 결과 주소의 쿼리)', () => {
  it('paymentId만 읽는다. PortOne이 붙인 code·message는 쓰지 않는다 (주소는 누구나 바꿀 수 있다)', () => {
    expect(parsePaymentResult({ paymentId: 'pay_1', code: 'FAILURE_TYPE_PG', message: '<b>가짜</b>' })).toEqual({
      paymentId: 'pay_1',
    })
  })

  it('값이 여러 개면 첫 번째, 없거나 비어 있으면 null', () => {
    expect(parsePaymentResult({ paymentId: ['pay_1', 'pay_2'] })).toEqual({ paymentId: 'pay_1' })
    expect(parsePaymentResult({})).toEqual({ paymentId: null })
    expect(parsePaymentResult({ paymentId: '' })).toEqual({ paymentId: null })
  })
})

describe('getPaymentResultPhase (결제 결과 화면 단계)', () => {
  const base = { paymentId: 'pay_1', confirming: false, status: null, error: null }
  const P = PAYMENT_RESULT_PHASE

  it('paymentId가 없으면 찾을 수 없음', () => {
    expect(getPaymentResultPhase({ ...base, paymentId: null })).toBe(P.NOT_FOUND)
  })

  it('서버에 확인하는 동안은 확인 중 (다시 확인 중에 남은 이전 오류보다 먼저)', () => {
    expect(getPaymentResultPhase({ ...base, confirming: true })).toBe(P.CONFIRMING)
    expect(getPaymentResultPhase({ ...base, confirming: true, error: new ApiError({ code: 'X', status: 500 }) })).toBe(
      P.CONFIRMING,
    )
  })

  it('서버가 PAID라고 할 때만 완료', () => {
    expect(getPaymentResultPhase({ ...base, status: PAYMENT_STATUS.PAID })).toBe(P.PAID)
  })

  it('아직 결제되지 않았으면(READY·FAILED) 다시 결제. 결제 시간이 지났는지는 결제 준비(409)가 판단한다', () => {
    expect(getPaymentResultPhase({ ...base, status: PAYMENT_STATUS.READY })).toBe(P.RETRYABLE)
    expect(getPaymentResultPhase({ ...base, status: PAYMENT_STATUS.FAILED })).toBe(P.RETRYABLE)
  })

  it('서버가 환불했으면(CANCELLED: 결제 시간이 지났거나 금액이 다름) 환불됨. 다시 결제하라고 하지 않는다', () => {
    expect(getPaymentResultPhase({ ...base, status: PAYMENT_STATUS.CANCELLED })).toBe(P.REFUNDED)
  })

  it('단계는 여섯 가지다. 만료 단계는 없다 (백엔드가 결제 마감 시각을 주지 않는다)', () => {
    expect(Object.values(P)).toEqual(['confirming', 'paid', 'retryable', 'refunded', 'notFound', 'unknown'])
  })

  it('없는 결제(404)는 찾을 수 없음, 그 밖의 실패는 확인하지 못함', () => {
    expect(getPaymentResultPhase({ ...base, error: new ApiError({ code: 'NOT_FOUND', status: 404 }) })).toBe(
      P.NOT_FOUND,
    )
    expect(getPaymentResultPhase({ ...base, error: new ApiError({ code: 'INTERNAL_ERROR', status: 500 }) })).toBe(
      P.UNKNOWN,
    )
  })
})

describe('paymentCompletionErrorMessage', () => {
  it('확인하지 못한 이유와 다음 할 일', () => {
    expect(paymentCompletionErrorMessage(new ApiError({ code: CLIENT_ERROR_CODE.NETWORK_ERROR, status: 0 }))).toBe(
      '네트워크 연결을 확인한 뒤 다시 확인해 주세요.',
    )
    expect(paymentCompletionErrorMessage(new ApiError({ code: 'TOKEN_EXPIRED', status: 401 }))).toBe(
      '로그인이 필요해요. 로그인한 뒤 다시 확인해 주세요.',
    )
    expect(paymentCompletionErrorMessage(new ApiError({ code: 'INTERNAL_ERROR', status: 500 }))).toBe(
      '잠시 후 다시 확인해 주세요. 결제가 됐다면 다시 결제하지 않아도 돼요.',
    )
  })
})
