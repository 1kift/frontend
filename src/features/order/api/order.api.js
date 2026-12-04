// 주문 API (docs/API.md 협의 필요 3의 합의 모양)
import { request } from '@/shared/api/http'
import { createdOrderSchema } from './order.schema'

/** 주문 만들기. 보내는 값은 eventId 하나다: 상품과 금액은 서버가 이벤트에서 정한다 (AGENTS.md CRITICAL). */
export function createOrder({ eventId }) {
  return request('/api/v1/orders', createdOrderSchema, { method: 'POST', body: { eventId } })
}
