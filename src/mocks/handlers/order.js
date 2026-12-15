// order 파트의 가짜 응답. 지금 백엔드(POST /api/v1/orders)와 같게 유지한다 (docs/API.md "주문").
// 요청은 { eventId: UUID } 하나다. 아래 MOCK_EVENT_ID 말고는 어떤 UUID든 주문이 만들어진다.
import { http, HttpResponse } from 'msw'
import { z } from 'zod'

/** 주문 실패를 볼 수 있는 eventId */
export const MOCK_EVENT_ID = Object.freeze({
  NOT_FOUND: '00000000-0000-4000-8000-000000000404', // 없는 이벤트
  NOT_OPEN: '00000000-0000-4000-8000-000000000001', // 판매 시간이 아님
  SOLD_OUT: '00000000-0000-4000-8000-000000000002', // 품절
  BUSY: '00000000-0000-4000-8000-000000000503', // 요청이 몰림
})

const eventIdSchema = z.guid() // UUID 모양만 본다

const FAILURES = {
  [MOCK_EVENT_ID.NOT_FOUND]: [404, 'EVENT_NOT_FOUND', '이벤트를 찾을 수 없습니다.'],
  [MOCK_EVENT_ID.NOT_OPEN]: [409, 'EVENT_NOT_OPEN', '판매 시간이 아닙니다.'],
  [MOCK_EVENT_ID.SOLD_OUT]: [409, 'OUT_OF_STOCK', '재고가 없습니다.'],
  [MOCK_EVENT_ID.BUSY]: [503, 'ORDER_LOCK_TIMEOUT', '주문을 처리하지 못했습니다.'],
}

let sequence = 0

function errorResponse(status, code, message, errors = []) {
  return HttpResponse.json({ success: false, error: { code, message, errors } }, { status })
}

export const orderHandlers = [
  // 주문 만들기
  http.post('*/api/v1/orders', async ({ request }) => {
    const { eventId } = await request.json()
    if (!eventIdSchema.safeParse(eventId).success) {
      return errorResponse(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.', [
        { field: 'eventId', reason: 'UUID여야 합니다.' },
      ])
    }
    if (FAILURES[eventId]) return errorResponse(...FAILURES[eventId])
    sequence += 1
    return HttpResponse.json(
      {
        success: true,
        data: {
          orderNo: `order-mock-${sequence}`,
          status: 'PENDING',
          totalPrice: 1000,
          // 백엔드처럼 오프셋이 없다. 화면은 이 값을 쓰지 않으므로 고정값이다 (협의 5·12).
          expiredAt: '2026-12-04T12:01:00',
        },
      },
      { status: 201 },
    )
  }),
]
