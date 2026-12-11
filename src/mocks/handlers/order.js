// order 파트의 가짜 응답. 형식은 docs/API.md 협의 필요 3의 합의 모양과 같게 유지한다.
// 에러 코드는 API.md에 있는 것만 쓴다 (전용 주문 에러 코드는 아직 없다, 협의 필요 9).
import { http, HttpResponse } from 'msw'
import { serverNow } from '@/shared/lib/server-time'

/** 특별하게 답하는 eventId. 이 밖의 eventId는 모두 주문이 만들어진다. */
export const MOCK_ORDER_EVENT_ID = Object.freeze({
  NO_EXPIRY: '00000000-0000-4000-8000-000000000001', // expiredAt 없이 답한다 (화면이 대신 계산하는지 확인)
  NOT_FOUND: '00000000-0000-4000-8000-000000000404', // 없는 이벤트
  CONFLICT: '00000000-0000-4000-8000-000000000409', // 지금은 살 수 없다 (예정, 마감, 품절 등)
})

const ORDER_EXPIRE_MS = 60_000
let sequence = 0

function errorResponse(status, code, message) {
  return HttpResponse.json({ success: false, error: { code, message, errors: [] } }, { status })
}

export const orderHandlers = [
  // 주문 만들기
  http.post('*/api/v1/orders', async ({ request }) => {
    const { eventId } = await request.json()
    if (eventId === MOCK_ORDER_EVENT_ID.NOT_FOUND) {
      return errorResponse(404, 'EVENT_NOT_FOUND', '이벤트를 찾을 수 없습니다.')
    }
    if (eventId === MOCK_ORDER_EVENT_ID.CONFLICT) {
      return errorResponse(409, 'CONFLICT', '지금은 주문할 수 없습니다.')
    }
    sequence += 1
    const data = { orderNo: `order-mock-${sequence}` }
    if (eventId !== MOCK_ORDER_EVENT_ID.NO_EXPIRY) {
      data.expiredAt = new Date(serverNow() + ORDER_EXPIRE_MS).toISOString()
    }
    return HttpResponse.json({ success: true, data }, { status: 201 })
  }),
]
