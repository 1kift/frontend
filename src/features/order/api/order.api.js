// 주문 API (docs/API.md "주문")
import { request } from '@/shared/api/http'
import { createdOrderSchema } from './order.schema'

/**
 * 주문 만들기. eventId는 이벤트 API가 주는 UUID다.
 * 상품과 금액은 보내지 않는다: 서버가 이벤트에서 정한다 (AGENTS.md CRITICAL).
 */
export function createOrder({ eventId }) {
  return request('/api/v1/orders', createdOrderSchema, { method: 'POST', body: { eventId } })
}
