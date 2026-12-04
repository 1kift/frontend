// payment feature의 가짜 응답. 형식은 docs/API.md와 같게 유지한다.
// 결제 확인(/payments/complete)은 docs/API.md 협의 필요 6의 합의 모양이다. 에러 코드는 API.md 공통 코드만 쓴다.
import { http, HttpResponse } from 'msw'
import { serverNow } from '@/shared/lib/server-time'

/**
 * 결제 확인에서 특별하게 답하는 paymentId. 이 밖의 paymentId는 모두 결제 완료(PAID)다.
 * 가짜 상점 값으로는 PortOne 결제창이 열리지 않으므로, 결과 화면은 /payments/result?paymentId=<값>으로 바로 열어 본다.
 */
export const MOCK_PAYMENT_ID = Object.freeze({
  READY: 'payment-mock-ready', // 완료되지 않았고 결제 시간이 남음
  EXPIRED: 'payment-mock-expired', // 완료되지 않았고 결제 시간이 지남
  NOT_FOUND: 'payment-mock-404', // 없는 결제
  ERROR: 'payment-mock-500', // 서버 오류
})

const ORDER_EXPIRE_MS = 60_000

function errorResponse(status, code, message) {
  return HttpResponse.json({ success: false, error: { code, message, errors: [] } }, { status })
}

export const paymentHandlers = [
  // 결제 준비. orderNo가 'expired'면 만료된 주문(409)을 흉내 낸다.
  http.post('*/api/v1/payments', async ({ request }) => {
    const { orderNo } = await request.json()
    if (orderNo === 'expired') {
      return HttpResponse.json(
        { success: false, error: { code: 'CONFLICT', message: '만료된 주문입니다.', errors: [] } },
        { status: 409 },
      )
    }
    return HttpResponse.json({
      success: true,
      data: {
        paymentId: `payment-${orderNo}`,
        orderName: '아메리카노 Tall',
        totalAmount: 1000,
        currency: 'KRW',
        payment: 'CARD',
        storeId: 'store-mock',
        channelKey: 'channel-key-mock',
        // 구매자 정보 (API 협의 14). 가짜 구매자다.
        buyer: { name: '홍길동', phone: '01000000000', email: 'buyer@example.com' },
      },
    })
  }),

  // 결제 확인. 서버가 PortOne에 결제를 조회한 결과를 흉내 낸다.
  http.post('*/api/v1/payments/complete', async ({ request }) => {
    const { paymentId } = await request.json()
    if (paymentId === MOCK_PAYMENT_ID.NOT_FOUND) return errorResponse(404, 'NOT_FOUND', '결제를 찾을 수 없습니다.')
    if (paymentId === MOCK_PAYMENT_ID.ERROR) return errorResponse(500, 'INTERNAL_ERROR', '서버 오류가 발생했습니다.')
    const now = serverNow()
    const result = {
      [MOCK_PAYMENT_ID.READY]: { status: 'READY', expiredAt: now + ORDER_EXPIRE_MS / 2 },
      [MOCK_PAYMENT_ID.EXPIRED]: { status: 'READY', expiredAt: now - 1_000 },
    }[paymentId] ?? { status: 'PAID', expiredAt: now + ORDER_EXPIRE_MS / 2 }
    return HttpResponse.json({
      success: true,
      data: {
        paymentId,
        orderNo: paymentId.replace(/^payment-/, ''),
        status: result.status,
        expiredAt: new Date(result.expiredAt).toISOString(),
      },
    })
  }),
]
