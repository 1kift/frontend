import { describe, expect, it } from 'vitest'
import { EVENT_PHASE } from '@/features/event'
import { ApiError, CLIENT_ERROR_CODE } from '@/shared/api/errors'
import {
  CHECKOUT_PHASE,
  createOrderErrorMessage,
  getCheckoutPhase,
  getExpiresAt,
  getOrderListRefetchInterval,
  getRemainingMs,
  getUnpaidOrderNo,
  ORDER_EXPIRE_MS,
  ORDER_STATUS,
  orderCheckoutErrorMessage,
  orderListErrorMessage,
  orderStatusLabel,
  parseExpiresAt,
  purchaseButtonLabel,
  resolveExpiresAt,
  toCheckoutQuery,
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

  it('주문 상태는 백엔드 OrderDisplayStatus와 같은 네 값이다', () => {
    expect(Object.values(ORDER_STATUS)).toEqual(['AWAITING_PAYMENT', 'PAID', 'EXPIRED', 'REFUNDED'])
    expect(Object.isFrozen(ORDER_STATUS)).toBe(true)
  })

  it('결제 전 확인 실패 문구: 무슨 일인지와 다음 할 일을 알려 준다', () => {
    const message = (status, code = 'X') => orderCheckoutErrorMessage(new ApiError({ status, code }))
    const unknown = '주문 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    expect(message(0, CLIENT_ERROR_CODE.NETWORK_ERROR)).toBe('네트워크 연결을 확인해 주세요.')
    expect(message(401, 'TOKEN_EXPIRED')).toBe('로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.')
    expect(message(404, 'ORDER_NOT_FOUND')).toBe('주문을 찾을 수 없어요. 이벤트에서 다시 주문해 주세요.')
    expect(message(0, CLIENT_ERROR_CODE.TIMEOUT)).toBe(unknown)
    expect(message(500)).toBe(unknown)
    expect(orderCheckoutErrorMessage(new Error('?'))).toBe(unknown)
  })
})

describe('내 주문 목록', () => {
  it('상태마다 정해진 이름이 있다', () => {
    expect(Object.values(ORDER_STATUS).map(orderStatusLabel)).toEqual(['결제 대기', '결제 완료', '기한 만료', '환불됨'])
  })

  it('결제할 수 있는 주문이 있을 때만 다시 불러온다 (1분이 지나면 서버가 만료로 알려 준다)', () => {
    expect(getOrderListRefetchInterval([{ payable: false }, { payable: true }])).toBe(10_000)
    expect(getOrderListRefetchInterval([{ payable: false }])).toBe(false)
    expect(getOrderListRefetchInterval([])).toBe(false)
  })

  it('불러오기 실패 문구', () => {
    const message = (status, code = 'X') => orderListErrorMessage(new ApiError({ status, code }))
    expect(message(0, CLIENT_ERROR_CODE.NETWORK_ERROR)).toBe('네트워크 연결을 확인해 주세요.')
    expect(message(401, 'TOKEN_EXPIRED')).toBe('로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.')
    expect(message(500)).toBe('주문 내역을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
  })
})

describe('구매(주문 만들기)', () => {
  it('toCheckoutQuery는 parseExpiresAt의 반대다', () => {
    expect(toCheckoutQuery(1_700_000_060_000)).toEqual({ expiresAt: '1700000060000' })
    expect(parseExpiresAt(toCheckoutQuery(1_700_000_060_000).expiresAt)).toBe(1_700_000_060_000)
    expect(toCheckoutQuery(null)).toEqual({}) // 마감 시각을 모르면 주소에 넣지 않는다
  })

  it('결제를 이어 갈 주문은 서버가 결제할 수 있다고 한 기존 주문뿐이다', () => {
    const error = (code, data) => new ApiError({ status: 409, code, data })
    const unpaid = { orderNo: 'order-1', status: ORDER_STATUS.AWAITING_PAYMENT, payable: true }
    expect(getUnpaidOrderNo(error('ALREADY_ORDERED', unpaid))).toBe('order-1')
    expect(getUnpaidOrderNo(error('ALREADY_ORDERED', { ...unpaid, payable: false }))).toBeNull()
    expect(getUnpaidOrderNo(error('ALREADY_ORDERED'))).toBeNull()
    expect(getUnpaidOrderNo(error('OUT_OF_STOCK'))).toBeNull()
    expect(getUnpaidOrderNo(new Error('?'))).toBeNull()
  })

  it('결제 마감 시각은 서버 값을 쓰고, 없으면 요청 시각 + 1분', () => {
    expect(resolveExpiresAt({ serverExpiresAt: 90_000, requestedAt: 1_000 })).toBe(90_000)
    expect(resolveExpiresAt({ serverExpiresAt: null, requestedAt: 1_000 })).toBe(61_000)
  })

  describe('구매 버튼 문구 (DESIGN.md "구매 버튼")', () => {
    // 2026-12-04 12:00 (서울) = 03:00 UTC
    const base = { openAt: Date.UTC(2026, 11, 4, 3, 0), price: 1000, loading: false }

    it('단계마다 정해진 문구', () => {
      expect(purchaseButtonLabel({ ...base, phase: EVENT_PHASE.SCHEDULED })).toBe('12:00 오픈')
      expect(purchaseButtonLabel({ ...base, phase: EVENT_PHASE.OPEN })).toBe('1,000원에 구매하기')
      expect(purchaseButtonLabel({ ...base, phase: EVENT_PHASE.ALL_RESERVED })).toBe('모두 결제 중이에요')
      expect(purchaseButtonLabel({ ...base, phase: EVENT_PHASE.SOLD_OUT })).toBe('모두 팔렸어요')
      expect(purchaseButtonLabel({ ...base, phase: EVENT_PHASE.CLOSED })).toBe('이벤트가 끝났어요')
    })

    it('요청 중이면 단계와 상관없이 요청 중 문구', () => {
      expect(purchaseButtonLabel({ ...base, phase: EVENT_PHASE.OPEN, loading: true })).toBe('주문하는 중이에요')
    })

    it('가격은 서버가 준 값을 그대로 표시한다', () => {
      expect(purchaseButtonLabel({ ...base, phase: EVENT_PHASE.OPEN, price: 12000 })).toBe('12,000원에 구매하기')
    })
  })

  describe('주문 실패 문구', () => {
    const apiError = (status, code = 'X') => new ApiError({ status, code })

    it('상태 코드별로 무슨 일인지와 다음 할 일을 알려 준다', () => {
      expect(createOrderErrorMessage(apiError(400, 'INVALID_INPUT'))).toBe(
        '주문 정보가 올바르지 않아요. 페이지를 새로고침해 주세요.',
      )
      expect(createOrderErrorMessage(apiError(401, 'TOKEN_EXPIRED'))).toBe(
        '로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.',
      )
      expect(createOrderErrorMessage(apiError(404, 'EVENT_NOT_FOUND'))).toBe(
        '이벤트를 찾을 수 없어요. 이벤트 목록에서 다시 골라 주세요.',
      )
      expect(createOrderErrorMessage(apiError(409, 'CONFLICT'))).toBe(
        '지금은 주문할 수 없어요. 이벤트 상태를 확인해 주세요.',
      )
    })

    it('판매 시간이 아님, 품절, 요청 몰림을 나눠서 알려 준다', () => {
      expect(createOrderErrorMessage(apiError(409, 'EVENT_NOT_OPEN'))).toBe(
        '지금은 판매 시간이 아니에요. 이벤트 시간을 확인해 주세요.',
      )
      // 결제하지 않은 주문이 만료되면 재고가 돌아올 수 있다 (docs/API.md "주문")
      expect(createOrderErrorMessage(apiError(409, 'OUT_OF_STOCK'))).toBe(
        '지금은 남은 수량이 없어요. 잠시 후 다시 확인해 주세요.',
      )
      for (const code of ['ORDER_LOCK_TIMEOUT', 'ORDER_RETRY_EXHAUSTED', 'STOCK_NOT_LOADED']) {
        expect(createOrderErrorMessage(apiError(503, code))).toBe(
          '요청이 몰려서 주문하지 못했어요. 잠시 후 다시 시도해 주세요.',
        )
      }
    })

    it('이미 주문한 이벤트는 산 것과 기한이 지난 것을 나눠서 알려 준다', () => {
      const message = (data) => createOrderErrorMessage(new ApiError({ status: 409, code: 'ALREADY_ORDERED', data }))
      expect(message({ status: ORDER_STATUS.PAID })).toBe('이미 참여한 이벤트예요. 내 상품에서 확인해 주세요.')
      expect(message({ status: ORDER_STATUS.EXPIRED })).toBe(
        '지난 주문을 정리하는 중이에요. 잠시 후 다시 시도해 주세요.',
      )
      // 기존 주문 정보가 없을 수도 있다 (docs/API.md "주문")
      expect(message(null)).toBe('이미 주문한 이벤트예요. 내 상품에서 주문을 확인해 주세요.')
    })

    it('네트워크 실패', () => {
      expect(createOrderErrorMessage(apiError(0, CLIENT_ERROR_CODE.NETWORK_ERROR))).toBe(
        '네트워크 연결을 확인해 주세요.',
      )
    })

    it('시간 초과나 응답 모양 오류는 주문이 만들어졌을 수도 있다고 보고 결과를 모른다고 알린다', () => {
      const message = '주문 결과를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
      expect(createOrderErrorMessage(apiError(0, CLIENT_ERROR_CODE.TIMEOUT))).toBe(message)
      expect(createOrderErrorMessage(apiError(201, CLIENT_ERROR_CODE.INVALID_RESPONSE))).toBe(message)
    })

    it('그 밖의 실패', () => {
      expect(createOrderErrorMessage(apiError(500, 'INTERNAL_SERVER_ERROR'))).toBe(
        '주문하지 못했어요. 잠시 후 다시 시도해 주세요.',
      )
      expect(createOrderErrorMessage(new Error('?'))).toBe('주문하지 못했어요. 잠시 후 다시 시도해 주세요.')
    })
  })
})
