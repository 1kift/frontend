import { describe, expect, it } from 'vitest'
import { reactive, readonly } from 'vue'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import {
  getPaymentResultPhase,
  parsePaymentResult,
  PAYMENT_RESULT_PHASE,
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
  it('PortOne이 code를 붙였으면 실패로 본다. message는 읽지 않는다 (문구는 코드로 정한다)', () => {
    expect(parsePaymentResult({ paymentId: 'pay_1', code: 'FAILURE_TYPE_PG', message: '<b>가짜</b>' })).toEqual({
      paymentId: 'pay_1',
      failed: true,
    })
  })

  it('code가 없거나 비어 있으면 실패가 아니다', () => {
    expect(parsePaymentResult({ paymentId: 'pay_1' })).toEqual({ paymentId: 'pay_1', failed: false })
    expect(parsePaymentResult({ paymentId: 'pay_1', code: '' })).toEqual({ paymentId: 'pay_1', failed: false })
  })

  it('값이 여러 개면 첫 번째, paymentId가 없거나 비어 있으면 null', () => {
    expect(parsePaymentResult({ paymentId: ['pay_1', 'pay_2'], code: ['X'] })).toEqual({ paymentId: 'pay_1', failed: true })
    expect(parsePaymentResult({})).toEqual({ paymentId: null, failed: false })
    expect(parsePaymentResult({ paymentId: '' })).toEqual({ paymentId: null, failed: false })
  })
})

describe('getPaymentResultPhase (결제 결과 화면 단계, PortOne 결제창 결과로만 정한다)', () => {
  const P = PAYMENT_RESULT_PHASE

  it('paymentId가 없으면 찾을 수 없음', () => {
    expect(getPaymentResultPhase({ paymentId: null, failed: false })).toBe(P.NOT_FOUND)
    expect(getPaymentResultPhase({ paymentId: null, failed: true })).toBe(P.NOT_FOUND)
  })

  it('PortOne이 실패를 알렸으면 실패', () => {
    expect(getPaymentResultPhase({ paymentId: 'pay_1', failed: true })).toBe(P.FAILED)
  })

  it('실패가 없으면 요청이 끝남. 서버 확인이 없으므로 완료 단계는 없다 (docs/PRD.md 문제 5)', () => {
    expect(getPaymentResultPhase({ paymentId: 'pay_1', failed: false })).toBe(P.REQUESTED)
    expect(Object.values(P)).toEqual(['requested', 'failed', 'notFound'])
  })
})
