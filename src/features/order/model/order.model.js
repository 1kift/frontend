// 주문 관련 순수 함수와 상수. 시각은 항상 now 인자로 받는다 (Date.now() 금지).
import { EVENT_PHASE } from '@/features/event'
import { CLIENT_ERROR_CODE } from '@/shared/api/errors'
import { formatClock, formatKrw } from '@/shared/lib/format'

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

// ── 결제 전 확인

/** 서버가 계산한 주문 상태 (백엔드 OrderDisplayStatus). 결제할 수 있는지는 상태가 아니라 payable로 본다. */
export const ORDER_STATUS = Object.freeze({
  AWAITING_PAYMENT: 'AWAITING_PAYMENT', // 결제 대기
  PAID: 'PAID', // 결제 완료
  EXPIRED: 'EXPIRED', // 결제하지 않고 기한이 지남
  REFUNDED: 'REFUNDED', // 결제됐지만 서버가 환불함
})

/** 결제 전 확인을 불러오지 못했을 때의 화면 문구 */
export function orderCheckoutErrorMessage(error) {
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  if (error?.status === 401) return '로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.'
  if (error?.status === 404) return '주문을 찾을 수 없어요. 이벤트에서 다시 주문해 주세요.'
  return '주문 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
}

// ── 내 주문 목록

const ORDER_STATUS_LABEL = Object.freeze({
  [ORDER_STATUS.AWAITING_PAYMENT]: '결제 대기',
  [ORDER_STATUS.PAID]: '결제 완료',
  [ORDER_STATUS.EXPIRED]: '기한 만료',
  [ORDER_STATUS.REFUNDED]: '환불됨',
})
const PAYABLE_REFETCH_MS = 10_000

/** 주문 상태 → 화면에 보여 줄 이름 */
export function orderStatusLabel(status) {
  return ORDER_STATUS_LABEL[status]
}

/** 결제할 수 있는 주문은 1분 안에 만료되므로, 있는 동안만 다시 불러온다. 만료는 화면이 아니라 서버가 정한다. */
export function getOrderListRefetchInterval(orders) {
  return orders.some((order) => order.payable) ? PAYABLE_REFETCH_MS : false
}

/** 내 주문 목록을 불러오지 못했을 때의 화면 문구 */
export function orderListErrorMessage(error) {
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  if (error?.status === 401) return '로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.'
  return '주문 내역을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
}

// ── 구매(주문 만들기)

/** 한 계정은 한 이벤트에 유효한 주문을 하나만 가질 수 있다 (docs/API.md "주문"). 또 주문하면 이 코드로 실패한다. */
const ALREADY_ORDERED = 'ALREADY_ORDERED'

/** 결제 마감 시각 → 체크아웃 주소의 쿼리. parseExpiresAt의 반대다. 마감 시각을 모르면(null) 빈 쿼리. */
export function toCheckoutQuery(expiresAt) {
  return expiresAt === null ? {} : { expiresAt: String(expiresAt) }
}

/** 주문 만들기 실패 → 결제를 이어 갈 수 있는 기존 주문 번호. 없으면 null. 이어 갈 수 있는지는 서버가 정한다(payable). */
export function getUnpaidOrderNo(error) {
  return error?.code === ALREADY_ORDERED && error.data?.payable ? error.data.orderNo : null
}

/** 결제 마감 시각: 주문 응답의 값을 쓰고, 없으면 요청 직전 서버 기준 시각 + 1분 (ADR-013, API 협의 12). */
export function resolveExpiresAt({ serverExpiresAt, requestedAt }) {
  return serverExpiresAt ?? getExpiresAt(requestedAt)
}

/** 구매 버튼 문구 (DESIGN.md "구매 버튼"). phase는 EVENT_PHASE 값이다. 요청 중이면 단계와 상관없이 요청 중 문구다. */
export function purchaseButtonLabel({ phase, openAt, price, loading }) {
  if (loading) return '주문하는 중이에요'
  if (phase === EVENT_PHASE.SCHEDULED) return `${formatClock(openAt)} 오픈`
  if (phase === EVENT_PHASE.ALL_RESERVED) return '모두 결제 중이에요'
  if (phase === EVENT_PHASE.SOLD_OUT) return '모두 팔렸어요'
  if (phase === EVENT_PHASE.CLOSED) return '이벤트가 끝났어요'
  return `${formatKrw(price)}에 구매하기`
}

function alreadyOrderedMessage(existingOrder) {
  if (existingOrder?.status === ORDER_STATUS.PAID) return '이미 참여한 이벤트예요. 내 상품에서 확인해 주세요.'
  // 기한이 지난 주문을 서버가 정리하면(30초마다) 다시 주문할 수 있다.
  if (existingOrder?.status === ORDER_STATUS.EXPIRED) return '지난 주문을 정리하는 중이에요. 잠시 후 다시 시도해 주세요.'
  return '이미 주문한 이벤트예요. 내 상품에서 주문을 확인해 주세요.'
}

/**
 * 주문 만들기 실패 → 화면 문구. 주문 에러 코드(docs/API.md "에러 코드")로 먼저 나누고, 나머지는 상태 코드로 나눈다.
 * 시간 초과·응답 모양 오류는 서버에서 주문이 만들어졌을 수 있으므로 "결과를 모른다"고 알린다.
 */
export function createOrderErrorMessage(error) {
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  if (error?.code === CLIENT_ERROR_CODE.TIMEOUT || error?.code === CLIENT_ERROR_CODE.INVALID_RESPONSE) {
    return '주문 결과를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
  if (error?.code === ALREADY_ORDERED) return alreadyOrderedMessage(error.data)
  if (error?.code === 'EVENT_NOT_OPEN') return '지금은 판매 시간이 아니에요. 이벤트 시간을 확인해 주세요.'
  // 결제하지 않은 주문이 만료되면 재고가 돌아올 수 있어서 "모두 끝났다"고 하지 않는다.
  if (error?.code === 'OUT_OF_STOCK') return '지금은 남은 수량이 없어요. 잠시 후 다시 확인해 주세요.'
  if (error?.status === 503) return '요청이 몰려서 주문하지 못했어요. 잠시 후 다시 시도해 주세요.'
  if (error?.status === 400) return '주문 정보가 올바르지 않아요. 페이지를 새로고침해 주세요.'
  if (error?.status === 401) return '로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.'
  if (error?.status === 404) return '이벤트를 찾을 수 없어요. 이벤트 목록에서 다시 골라 주세요.'
  if (error?.status === 409) return '지금은 주문할 수 없어요. 이벤트 상태를 확인해 주세요.'
  return '주문하지 못했어요. 잠시 후 다시 시도해 주세요.'
}
