// 주문 API (docs/API.md "주문")
import { request } from '@/shared/api/http'
import { computeOffset, serverNow } from '@/shared/lib/server-time'
import { createdOrderSchema, existingOrderSchema, orderCheckoutSchema, orderPageSchema } from './order.schema'

const PAGE_SIZE = 10

/** 로그인한 사람의 주문 (최신순). page는 0부터. */
export function getOrders({ page = 0, signal } = {}) {
  return request(`/api/v1/orders?page=${page}&size=${PAGE_SIZE}`, orderPageSchema, { signal })
}

/**
 * 주문 만들기. eventId는 이벤트 API가 주는 UUID다.
 * 상품과 금액은 보내지 않는다: 서버가 이벤트에서 정한다 (AGENTS.md CRITICAL).
 * 이미 주문한 이벤트면 ALREADY_ORDERED로 실패하고, error.data에 기존 주문 { orderNo, status, payable }이 있다 (없으면 null).
 */
export function createOrder({ eventId }) {
  return request('/api/v1/orders', createdOrderSchema, {
    method: 'POST',
    body: { eventId },
    errorDataSchema: existingOrderSchema,
  })
}

/**
 * 결제 전 확인. 만료되거나 이미 결제된 주문도 성공으로 온다 (status, payable로 구분).
 *
 * expiresAt은 serverNow()와 바로 비교할 수 있게 맞춘 값이다. 응답 시각에는 타임존이 없고(협의 5) 기기 시계도
 * 틀릴 수 있어서(협의 4), 절대 시각 대신 서버가 같이 준 두 시각의 차이(expiredAt - serverTime)만 믿는다.
 */
export async function getOrderCheckout(orderNo, { signal } = {}) {
  const requestedAt = serverNow()
  const { serverTime, ...checkout } = await request(
    `/api/v1/orders/${encodeURIComponent(orderNo)}/checkout`,
    orderCheckoutSchema,
    { signal },
  )
  const offset = computeOffset({ serverTime, requestedAt, receivedAt: serverNow() })
  return { ...checkout, expiresAt: checkout.expiresAt - offset }
}
