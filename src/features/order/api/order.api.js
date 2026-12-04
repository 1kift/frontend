// 주문 API (docs/API.md, 지금 백엔드 모양)
import { request } from '@/shared/api/http'
import { createdOrderSchema } from './order.schema'

/**
 * 주문 만들기. 지금 백엔드는 숫자 eventId·productId를 받는다 (docs/API.md 협의 3).
 * 금액은 보내지 않는다: 서버가 정한다 (AGENTS.md CRITICAL).
 */
export function createOrder({ eventId, productId }) {
  return request('/api/v1/orders', createdOrderSchema, { method: 'POST', body: { eventId, productId } })
}
