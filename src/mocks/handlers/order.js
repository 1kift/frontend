// order 파트의 가짜 응답. 지금 백엔드(POST /api/v1/orders)와 같게 유지한다 (docs/API.md).
// 백엔드는 이벤트·상품을 확인하지 않는다: ID가 양의 정수면 주문이 만들어지고, 아니면 400 INVALID_INPUT이다.
// 응답은 { orderNo }뿐이다 (결제 마감 시각은 주지 않는다, 협의 12).
import { http, HttpResponse } from 'msw'

let sequence = 0

const isPositiveInteger = (value) => Number.isInteger(value) && value > 0

export const orderHandlers = [
  // 주문 만들기
  http.post('*/api/v1/orders', async ({ request }) => {
    const { eventId, productId } = await request.json()
    const errors = [
      ['eventId', eventId],
      ['productId', productId],
    ]
      .filter(([, value]) => !isPositiveInteger(value))
      .map(([field]) => ({ field, reason: '양의 정수여야 합니다.' }))
    if (errors.length > 0) {
      return HttpResponse.json(
        { success: false, error: { code: 'INVALID_INPUT', message: '입력값이 올바르지 않습니다.', errors } },
        { status: 400 },
      )
    }
    sequence += 1
    return HttpResponse.json({ success: true, data: { orderNo: `order-mock-${sequence}` } }, { status: 201 })
  }),
]
