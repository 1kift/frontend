// payment feature의 가짜 응답. 형식은 docs/API.md와 같게 유지한다.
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
        orderName: '아메리카노 Tall',
        totalAmount: 1000,
        currency: 'KRW',
        payment: 'CARD',
        storeId: 'store-mock',
        channelKey: 'channel-key-mock',
      },
    })
  }),
]
