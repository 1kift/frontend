// payment feature의 가짜 응답. 지금 백엔드(POST /api/v1/payments)와 같게 유지한다 (docs/API.md).
// 백엔드에는 결제 확인 API가 없다 (협의 6). 결과 화면은 /payments/result?paymentId=<값>(&code=<값>)으로 바로 열어 본다.
import { http, HttpResponse } from 'msw'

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
]
