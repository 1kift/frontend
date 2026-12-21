// payment feature의 가짜 응답. 지금 백엔드(PaymentController)와 같게 유지한다 (docs/API.md).
// 에러 코드는 API.md 공통 코드만 쓴다 (주문·결제는 전용 코드가 없다).
import { http, HttpResponse } from 'msw'

/**
 * 결제 확인에서 특별하게 답하는 paymentId. 그 밖에는 결제창의 PG 오류가 오면 미결제, 없으면 완료로 가정한다.
 * 가짜 상점 값으로는 PortOne 결제창이 열리지 않으므로, 결과 화면은 /payments/result?paymentId=<값>으로 바로 열어 본다.
 */
export const MOCK_PAYMENT_ID = Object.freeze({
  READY: 'payment-mock-ready', // 아직 결제되지 않음 (PortOne에 결제가 없거나 결제 전)
  CANCELLED: 'payment-mock-cancelled', // 결제 시간이 지나 서버가 환불함
  NOT_FOUND: 'payment-mock-404', // 없는 결제, 남의 결제
  ERROR: 'payment-mock-502', // 서버가 PortOne 조회에 실패함 (백엔드는 502 + INTERNAL_ERROR)
})

function errorResponse(status, code, message) {
  return HttpResponse.json({ success: false, error: { code, message, errors: [] } }, { status })
}

export const paymentHandlers = [
  // 결제 준비. orderNo가 'expired'면 만료된 주문(409)을 흉내 낸다.
  http.post('*/api/v1/payments', async ({ request }) => {
    const { orderNo } = await request.json()
    if (orderNo === 'expired') return errorResponse(409, 'CONFLICT', '결제 대기 상태의 주문만 결제할 수 있습니다.')
    return HttpResponse.json({
      success: true,
      data: {
        paymentId: `payment-${orderNo}`,
        orderName: '1K Gift 쿠폰 1장', // 지금 백엔드의 고정 상품명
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

  // 결제 확인. 서버가 PortOne에 결제를 조회해 확인한 결과를 흉내 낸다. 응답은 { paymentId, orderNo, status }.
  http.post('*/api/v1/payments/complete', async ({ request }) => {
    const { paymentId, code } = await request.json()
    if (paymentId === MOCK_PAYMENT_ID.NOT_FOUND) return errorResponse(404, 'NOT_FOUND', '결제를 찾을 수 없습니다.')
    if (paymentId === MOCK_PAYMENT_ID.ERROR) {
      return errorResponse(502, 'INTERNAL_ERROR', '포트원 결제 조회에 실패했습니다.')
    }
    let status = 'PAID'
    if (paymentId === MOCK_PAYMENT_ID.CANCELLED) status = 'CANCELLED'
    else if (code === 'FAILURE_TYPE_PG') status = 'FAILED'
    else if (paymentId === MOCK_PAYMENT_ID.READY) status = 'READY'
    return HttpResponse.json({
      success: true,
      data: { paymentId, orderNo: paymentId.replace(/^payment-/, ''), status },
    })
  }),
]
