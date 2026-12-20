// 관리자 API (docs/API.md "상품·이벤트 관리", "채팅 관리자 API"). 모두 ADMIN만 부를 수 있다 (최근 채팅만 공개).
// 이벤트 목록은 event의 useEventListQuery, 제재 목록과 원문은 chat의 useChatSanctions를 쓴다.
import { request } from '@/shared/api/http'
import {
  adminChatsSchema,
  adminEventSchema,
  adminMemberPageSchema,
  adminProductPageSchema,
  adminProductSchema,
  changeResultSchema,
  sanctionResultSchema,
} from './admin.schema'

const PAGE_SIZE = 20
const MAX_PAGE_SIZE = 100
const KOREA_OFFSET_MS = 9 * 60 * 60_000

/** 빈 조건(빈 문자열, null)은 빼고 주소에 붙일 쿼리를 만든다. false는 조건이라서 남긴다. */
function toQuery(params) {
  return new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null))
}

/** epoch ms → 백엔드가 받는 타임존 없는 한국 시각 ("2026-12-04T12:00:00") */
function toLocalDateTime(epochMs) {
  return new Date(epochMs + KOREA_OFFSET_MS).toISOString().slice(0, 19)
}

const productPath = (code) => `/api/v1/products/${encodeURIComponent(code)}`
const eventPath = (eventId) => `/api/v1/events/${encodeURIComponent(eventId)}`
const chatPath = (chatId) => `/api/v1/admin/chats/messages/${encodeURIComponent(chatId)}`

// ── 상품

/** 상품 목록 (코드 순). keyword는 이름이나 코드의 일부. page는 0부터. */
export function getProducts({ keyword = '', includeDeleted = false, page = 0, size = PAGE_SIZE, signal } = {}) {
  return request(`/api/v1/products?${toQuery({ keyword, includeDeleted, page, size })}`, adminProductPageSchema, {
    signal,
  })
}

/** 삭제하지 않은 상품 전부. 이벤트에 쓸 상품을 고를 때 쓴다. */
export async function getAllProducts({ signal } = {}) {
  const products = []
  let page = 0
  let hasNext = true
  while (hasNext) {
    const result = await getProducts({ page, size: MAX_PAGE_SIZE, signal })
    products.push(...result.items)
    hasNext = result.hasNext
    page += 1
  }
  return products
}

/** 상품 한 건. 삭제한 상품도 온다. */
export function getProduct(code, { signal } = {}) {
  return request(productPath(code), adminProductSchema, { signal })
}

export function createProduct({ code, name, price, stock }) {
  return request('/api/v1/products', changeResultSchema, { method: 'POST', body: { code, name, price, stock } })
}

/** 상품 수정. 코드는 바꿀 수 없다. 재고는 보낸 값으로 덮어쓴다. */
export function updateProduct({ code, name, price, stock }) {
  return request(productPath(code), changeResultSchema, { method: 'PUT', body: { name, price, stock } })
}

export function deleteProduct(code) {
  return request(productPath(code), changeResultSchema, { method: 'DELETE' })
}

export function restoreProduct(code) {
  return request(`${productPath(code)}/restore`, changeResultSchema, { method: 'POST' })
}

// ── 이벤트

function toEventBody({ productCode, price, stock, openAt, closeAt }) {
  return { productCode, price, stock, openAt: toLocalDateTime(openAt), closeAt: toLocalDateTime(closeAt) }
}

/** 이벤트 한 건 (상품 이름과 재고 포함) */
export function getEvent(eventId, { signal } = {}) {
  return request(eventPath(eventId), adminEventSchema, { signal })
}

/** 이벤트 등록. openAt, closeAt은 epoch ms. stock만큼 상품 재고가 줄어든다. */
export function createEvent(event) {
  return request('/api/v1/events', changeResultSchema, { method: 'POST', body: toEventBody(event) })
}

/** 이벤트 수정. 시작한 이벤트는 409 EVENT_ALREADY_STARTED. */
export function updateEvent({ eventId, ...event }) {
  return request(eventPath(eventId), changeResultSchema, { method: 'PUT', body: toEventBody(event) })
}

/** 이벤트 삭제. 시작한 이벤트는 409 EVENT_ALREADY_STARTED. 재고는 상품으로 돌아간다. */
export function deleteEvent(eventId) {
  return request(eventPath(eventId), changeResultSchema, { method: 'DELETE' })
}

// ── 회원 (조회만. ADR-020)

/** 회원 목록. withdrawn: true 탈퇴 회원만, false 활성 회원만, null 전체. */
export function getMembers({ name = '', withdrawn = null, page = 0, signal } = {}) {
  return request(`/api/v1/users?${toQuery({ name, withdrawn, page, size: PAGE_SIZE })}`, adminMemberPageSchema, {
    signal,
  })
}

// ── 채팅 (server-chat)

/** 최근 24시간의 마지막 30개, 오래된 순. 더 오래된 채팅을 주는 API는 없다 (ADR-020). */
export function getRecentChats({ signal } = {}) {
  return request('/api/v1/chats', adminChatsSchema, { signal })
}

/** 채팅 숨김. 모든 사람의 화면에서 바로 사라지고 되돌리는 API는 없다. */
export function hideChat(chatId) {
  return request(`${chatPath(chatId)}/hide`, changeResultSchema, { method: 'POST' })
}

/** 채팅을 쓴 회원에게 경고 (30초 전송 제한). reason은 SPAM, ABUSE, ADVERTISEMENT, PRIVACY, OTHER. */
export function warnChat({ chatId, reason }) {
  return request(`${chatPath(chatId)}/warnings`, sanctionResultSchema, { method: 'POST', body: { reason } })
}

/** 채팅을 쓴 회원을 정지 (관리자가 풀 때까지). 이미 정지된 회원이면 409 CONFLICT. */
export function banChat({ chatId, reason }) {
  return request(`${chatPath(chatId)}/bans`, sanctionResultSchema, { method: 'POST', body: { reason } })
}

/** 제재 해제. sanctionId는 chat의 useChatSanctions가 주는 문자열 ID. */
export function revokeSanction(sanctionId) {
  return request(`/api/v1/admin/chats/sanctions/${encodeURIComponent(sanctionId)}/revoke`, changeResultSchema, {
    method: 'POST',
  })
}
