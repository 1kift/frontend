// 주문 관련 순수 함수와 상수. 시각은 항상 now 인자로 받는다 (Date.now() 금지).

/** 주문은 만들어진 뒤 1분 안에 결제해야 한다 (백엔드 OrderService). */
export const ORDER_EXPIRE_MS = 60_000

export const CHECKOUT_PHASE = Object.freeze({
  READY: 'ready', // 결제할 수 있음
  PAYING: 'paying', // 결제창을 여는 중
  EXPIRED: 'expired', // 결제 시간이 지남
})

/** 주문을 만든 시각(서버 기준) → 결제 마감 시각 */
export function getExpiresAt(orderedAt) {
  return orderedAt + ORDER_EXPIRE_MS
}

/**
 * 체크아웃 주소의 expiresAt 쿼리 → epoch ms. 없거나 숫자가 아니면 null(마감 시각 모름).
 * 주문을 만든 화면이 /checkout/:orderNo?expiresAt=<epoch ms>로 넘긴다 (docs/ARCHITECTURE.md 7절).
 */
export function parseExpiresAt(value) {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null
  return Number(raw)
}

/** 남은 결제 시간(ms). 마감 시각을 모르면 null. */
export function getRemainingMs(expiresAt, now) {
  if (expiresAt === null) return null
  return Math.max(0, expiresAt - now)
}

/** 화면 단계. 마감이 지났으면 결제 중이어도 EXPIRED다. */
export function getCheckoutPhase({ expiresAt, now, paying }) {
  if (expiresAt !== null && now >= expiresAt) return CHECKOUT_PHASE.EXPIRED
  if (paying) return CHECKOUT_PHASE.PAYING
  return CHECKOUT_PHASE.READY
}
