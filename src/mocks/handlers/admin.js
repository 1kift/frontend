// admin 파트의 가짜 응답. 백엔드와 같은 모양과 에러 코드를 쓴다 (docs/API.md "상품·이벤트 관리", "채팅 관리자 API").
// 상품, 회원, 채팅, 제재는 메모리에 있어서 바꾸면 목록에도 반영된다. 새로고침하면 처음으로 돌아간다.
// 이벤트 목록은 event 파트의 가짜 응답이라서, 여기서 등록·수정·삭제한 이벤트는 상세에만 반영된다.
// 권한은 확인하지 않는다 (가짜 토큰에는 권한이 없다).
import { http, HttpResponse } from 'msw'
import { serverNow } from '@/shared/lib/server-time'
import { MOCK_EVENTS } from './event'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const KOREA_OFFSET_MS = 9 * 60 * MINUTE

/** epoch ms → 백엔드처럼 타임존 없는 한국 시간 문자열 */
const toLocalDateTime = (ms) => new Date(ms + KOREA_OFFSET_MS).toISOString().slice(0, 19)
const fromLocalDateTime = (value) => Date.parse(`${value}+09:00`)

const startedAt = serverNow()
const uuid = (number) => `22222222-2222-4222-8222-${String(number).padStart(12, '0')}`

function ok(data, status = 200) {
  return HttpResponse.json({ success: true, data }, { status })
}

function fail(status, code, message, errors = []) {
  return HttpResponse.json({ success: false, error: { code, message, errors } }, { status })
}

function pageOf(items, params, defaultSize = 20) {
  const page = Number(params.get('page') ?? 0)
  const size = Number(params.get('size') ?? defaultSize)
  const end = (page + 1) * size
  return {
    content: items.slice(page * size, end),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.ceil(items.length / size),
    hasNext: end < items.length,
  }
}

/** rules의 필드마다 검사해서 맞지 않으면 400 응답, 모두 맞으면 null */
function invalidInput(body, rules) {
  const errors = Object.entries(rules)
    .filter(([field, isValid]) => !isValid(body[field]))
    .map(([field]) => ({ field, reason: '형식이 올바르지 않습니다.' }))
  return errors.length ? fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.', errors) : null
}

const isCount = (min) => (value) => Number.isInteger(value) && value >= min
const isCode = (value) => /^[A-Z0-9-]{1,20}$/.test(value ?? '')

// ── 상품

const PRODUCT_RULES = {
  name: (value) => Boolean(value?.trim()) && value.length <= 20,
  price: isCount(0),
  stock: isCount(0),
}

// 두 번째 페이지까지 볼 수 있게 20개보다 많이 둔다.
const products = [
  { code: 'CAKE-01', name: '딸기 케이크', price: 35000, stock: 20, deleted: false },
  { code: 'COFFEE-01', name: '아메리카노', price: 4500, stock: 100, deleted: false },
  { code: 'CHICKEN-01', name: '후라이드 치킨', price: 20000, stock: 0, deleted: true },
  ...Array.from({ length: 20 }, (_, index) => ({
    code: `GIFT-${String(index + 1).padStart(2, '0')}`,
    name: `편의점 상품권 ${index + 1}`,
    price: 5000,
    stock: 10,
    deleted: false,
  })),
].map((product) => ({ ...product, createdAt: toLocalDateTime(startedAt - 7 * DAY), updatedAt: toLocalDateTime(startedAt - DAY) }))

const findProduct = (code) => products.find((product) => product.code === code)
const findActiveProduct = (code) => products.find((product) => product.code === code && !product.deleted)
const productNotFound = () => fail(404, 'PRODUCT_NOT_FOUND', '상품을 찾을 수 없습니다.')
const toProductResponse = ({ code, name, price, stock }) => ({ code, name, price, stock })

const productHandlers = [
  http.get('*/api/v1/products', ({ request }) => {
    const params = new URL(request.url).searchParams
    const keyword = (params.get('keyword') ?? '').trim().toLowerCase()
    const found = products
      .filter((product) => params.get('includeDeleted') === 'true' || !product.deleted)
      .filter((product) => `${product.code}\n${product.name}`.toLowerCase().includes(keyword))
      .sort((a, b) => (a.code < b.code ? -1 : 1))
    return ok(pageOf(found, params))
  }),

  http.get('*/api/v1/products/:code', ({ params }) => {
    const product = findProduct(params.code)
    return product ? ok(product) : productNotFound()
  }),

  http.post('*/api/v1/products', async ({ request }) => {
    const { code, name, price, stock } = await request.json()
    const invalid = invalidInput({ code, name, price, stock }, { code: isCode, ...PRODUCT_RULES })
    if (invalid) return invalid
    // 삭제한 상품의 코드도 다시 쓸 수 없다.
    if (findProduct(code)) return fail(409, 'DUPLICATE_PRODUCT_CODE', '이미 사용 중인 상품 코드입니다.')
    const now = toLocalDateTime(serverNow())
    const product = { code, name, price, stock, deleted: false, createdAt: now, updatedAt: now }
    products.push(product)
    return ok(toProductResponse(product), 201)
  }),

  http.put('*/api/v1/products/:code', async ({ params, request }) => {
    const { name, price, stock } = await request.json()
    const invalid = invalidInput({ name, price, stock }, PRODUCT_RULES)
    if (invalid) return invalid
    const product = findActiveProduct(params.code)
    if (!product) return productNotFound()
    Object.assign(product, { name, price, stock, updatedAt: toLocalDateTime(serverNow()) })
    return ok(toProductResponse(product))
  }),

  http.delete('*/api/v1/products/:code', ({ params }) => {
    const product = findActiveProduct(params.code)
    if (!product) return productNotFound()
    product.deleted = true
    return ok()
  }),

  http.post('*/api/v1/products/:code/restore', ({ params }) => {
    const product = findProduct(params.code)
    if (!product) return productNotFound()
    if (!product.deleted) return fail(409, 'PRODUCT_NOT_DELETED', '삭제된 상품이 아닙니다.')
    product.deleted = false
    return ok(toProductResponse(product))
  }),
]

// ── 이벤트 (목록과 다음 이벤트는 event.js)

const EVENT_RULES = {
  productCode: isCode,
  price: isCount(0),
  stock: isCount(1),
  openAt: (value) => !Number.isNaN(fromLocalDateTime(value)),
  closeAt: (value) => !Number.isNaN(fromLocalDateTime(value)),
}

const events = new Map(
  MOCK_EVENTS.map((event) => [
    event.eventId,
    { ...event, productCode: 'COFFEE-01', totalStock: 10, remainingStock: serverNow() < event.openAt ? 10 : 7 },
  ]),
)
let nextEventNumber = 1

const eventNotFound = () => fail(404, 'EVENT_NOT_FOUND', '이벤트를 찾을 수 없습니다.')
const alreadyStarted = () => fail(409, 'EVENT_ALREADY_STARTED', '이미 시작한 이벤트입니다.')

function toEventResponse(event) {
  return {
    ...event,
    productName: findProduct(event.productCode).name,
    openAt: toLocalDateTime(event.openAt),
    closeAt: toLocalDateTime(event.closeAt),
    status: 'OPEN', // 시각이 지나도 바뀌지 않는다
  }
}

/** 요청을 검사하고 상품 재고를 옮긴다. 거절하면 { error }, 성공하면 { event } */
function saveEvent(eventId, body, previous = null) {
  const invalid = invalidInput(body, EVENT_RULES)
  if (invalid) return { error: invalid }
  const openAt = fromLocalDateTime(body.openAt)
  const closeAt = fromLocalDateTime(body.closeAt)
  if (openAt >= closeAt) return { error: fail(400, 'INVALID_EVENT_PERIOD', '시작 시각이 종료 시각보다 빨라야 합니다.') }
  const product = findActiveProduct(body.productCode)
  if (!product) return { error: productNotFound() }
  // 수정할 때는 먼저 배정했던 재고를 돌려받았다고 보고 검사한다.
  const returned = previous?.productCode === product.code ? previous.totalStock : 0
  if (body.stock > product.stock + returned) {
    return { error: fail(409, 'INSUFFICIENT_PRODUCT_STOCK', '상품 재고가 부족합니다.') }
  }
  if (previous) findProduct(previous.productCode).stock += previous.totalStock
  product.stock -= body.stock
  const event = {
    eventId,
    productCode: product.code,
    price: body.price,
    totalStock: body.stock,
    remainingStock: body.stock,
    openAt,
    closeAt,
  }
  events.set(eventId, event)
  return { event }
}

const eventAdminHandlers = [
  http.get('*/api/v1/events/:eventId', ({ params }) => {
    const event = events.get(params.eventId)
    return event ? ok(toEventResponse(event)) : eventNotFound()
  }),

  http.post('*/api/v1/events', async ({ request }) => {
    const { event, error } = saveEvent(uuid(nextEventNumber++), await request.json())
    return error ?? ok(toEventResponse(event), 201)
  }),

  http.put('*/api/v1/events/:eventId', async ({ params, request }) => {
    const previous = events.get(params.eventId)
    if (!previous) return eventNotFound()
    if (previous.openAt <= serverNow()) return alreadyStarted()
    const { event, error } = saveEvent(params.eventId, await request.json(), previous)
    return error ?? ok(toEventResponse(event))
  }),

  http.delete('*/api/v1/events/:eventId', ({ params }) => {
    const event = events.get(params.eventId)
    if (!event) return eventNotFound()
    if (event.openAt <= serverNow()) return alreadyStarted()
    findProduct(event.productCode).stock += event.remainingStock
    events.delete(params.eventId)
    return ok()
  }),
]

// ── 회원. 이름과 번호는 모두 지어낸 값이다.

const member = (number, values) => ({
  email: `member${number}@example.com`,
  name: `회원${number}`,
  nickname: `닉네임${number}`,
  phone: `0100000${String(number).padStart(4, '0')}`,
  role: 'USER',
  deleted: false,
  createdAt: toLocalDateTime(startedAt - number * DAY),
  deletedAt: null,
  ...values,
})

const members = [
  member(1, { name: '관리자', nickname: '운영자', role: 'ADMIN' }),
  member(2, { name: '홍길동', nickname: '길동' }),
  member(3, { name: '김탈퇴', nickname: '떠난사람', deleted: true, deletedAt: toLocalDateTime(startedAt - DAY) }),
  ...Array.from({ length: 22 }, (_, index) => member(index + 4)),
]

const memberHandlers = [
  http.get('*/api/v1/users', ({ request }) => {
    const params = new URL(request.url).searchParams
    const name = (params.get('name') ?? '').trim()
    const withdrawn = params.get('withdrawn')
    const found = members
      .filter((item) => item.name.includes(name))
      .filter((item) => withdrawn === null || String(item.deleted) === withdrawn)
    return ok(pageOf(found, params))
  }),
]

// ── 채팅 (server-chat)

const REASONS = ['SPAM', 'ABUSE', 'ADVERTISEMENT', 'PRIVACY', 'OTHER']
const WARNING_MS = 30_000

/** 오래된 순. masked는 서버의 판별기가 가린 채팅이다. */
let chats = [
  { nickname: '커피좋아', content: '오늘 이벤트 몇 시에 열려요?' },
  { nickname: '운영자', content: '12시에 열려요. 조금만 기다려 주세요!', role: 'ADMIN' },
  { nickname: '도배왕', content: '나도 커피 나도 커피 나도 커피' },
  { nickname: '도배왕', content: '나도 커피 나도 커피 나도 커피 나도 커피' },
  { nickname: '광고봇', content: '지금 가입하면 무료 쿠폰을 드려요', masked: true },
  { nickname: '천원의행복', content: '이번에는 꼭 사고 싶어요. '.repeat(8).trim() },
].map((chat, index, all) => ({
  chatId: uuid(1000 + index),
  role: 'USER',
  masked: false,
  sentAt: startedAt - (all.length - index) * MINUTE,
  ...chat,
}))
const history = new Map(chats.map((chat) => [chat.chatId, chat]))

const sanctions = []
const chatNotFound = () => fail(404, 'NOT_FOUND', '보관 중인 채팅을 찾을 수 없습니다.')
const isActive = (sanction) =>
  sanction.revokedAt === null && (sanction.expiresAt === null || serverNow() < sanction.expiresAt)

function toSanctionResponse(sanction) {
  const toTime = (ms) => (ms === null ? null : toLocalDateTime(ms))
  return {
    id: sanction.id,
    chatId: sanction.chatId,
    nickname: history.get(sanction.chatId).nickname,
    sanctionType: sanction.sanctionType,
    reason: sanction.reason,
    expiresAt: toTime(sanction.expiresAt),
    revokedAt: toTime(sanction.revokedAt),
    revoked: sanction.revokedAt !== null,
    active: isActive(sanction),
    createdAt: toTime(sanction.createdAt),
    createdBy: 1,
    updatedBy: 1,
  }
}

async function sanctionChat(chatId, sanctionType, request) {
  const { reason } = await request.json()
  if (!REASONS.includes(reason)) return fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.')
  const chat = chats.find((item) => item.chatId === chatId)
  if (!chat) return chatNotFound()
  if (chat.role === 'ADMIN') return fail(403, 'FORBIDDEN', '관리자에게는 채팅 경고 또는 정지를 적용할 수 없습니다.')
  // 같은 채팅을 같은 종류로 다시 제재하면 풀렸거나 끝난 제재라도 그대로 돌려준다.
  const existing = sanctions.find((item) => item.chatId === chatId && item.sanctionType === sanctionType)
  if (existing) return ok(toSanctionResponse(existing))
  const banned = sanctions.some(
    (item) => item.sanctionType === 'BAN' && isActive(item) && history.get(item.chatId).nickname === chat.nickname,
  )
  if (banned) return fail(409, 'CONFLICT', '이미 채팅이 정지된 회원입니다.')
  const now = serverNow()
  const sanction = {
    id: sanctions.length + 1,
    chatId,
    sanctionType,
    reason,
    createdAt: now,
    expiresAt: sanctionType === 'WARNING' ? now + WARNING_MS : null,
    revokedAt: null,
  }
  sanctions.push(sanction)
  return ok(toSanctionResponse(sanction))
}

const findSanction = (id) => sanctions.find((item) => String(item.id) === id)

const chatHandlers = [
  http.get('*/api/v1/chats', () =>
    ok(
      chats.map(({ chatId, nickname, content, role, masked, sentAt }) => ({
        chatId,
        nickname,
        content: masked ? '*****' : content,
        role,
        createdAt: toLocalDateTime(sentAt),
      })),
    ),
  ),

  http.post('*/api/v1/admin/chats/messages/:chatId/hide', ({ params }) => {
    if (!chats.some((chat) => chat.chatId === params.chatId)) return chatNotFound()
    chats = chats.filter((chat) => chat.chatId !== params.chatId)
    return ok({ eventType: 'CHAT_HIDDEN', chatId: params.chatId })
  }),

  http.post('*/api/v1/admin/chats/messages/:chatId/warnings', ({ params, request }) =>
    sanctionChat(params.chatId, 'WARNING', request),
  ),

  http.post('*/api/v1/admin/chats/messages/:chatId/bans', ({ params, request }) =>
    sanctionChat(params.chatId, 'BAN', request),
  ),

  // 최신순. activeOnly는 없으면 true다.
  http.get('*/api/v1/admin/chats/sanctions', ({ request }) => {
    const params = new URL(request.url).searchParams
    const found = sanctions.filter((item) => params.get('activeOnly') === 'false' || isActive(item)).reverse()
    return ok(pageOf(found.map(toSanctionResponse), params, 30))
  }),

  http.get('*/api/v1/admin/chats/sanctions/:id/evidence', ({ params }) => {
    const sanction = findSanction(params.id)
    if (!sanction) return fail(404, 'NOT_FOUND', '리소스를 찾을 수 없습니다.')
    const { chatId, nickname, content, sentAt } = history.get(sanction.chatId)
    return ok({ chatId, nickname, content, sentAt: toLocalDateTime(sentAt) })
  }),

  http.post('*/api/v1/admin/chats/sanctions/:id/revoke', ({ params }) => {
    const sanction = findSanction(params.id)
    if (!sanction) return fail(404, 'NOT_FOUND', '리소스를 찾을 수 없습니다.')
    if (sanction.revokedAt === null) {
      if (!isActive(sanction)) return fail(409, 'CONFLICT', '이미 만료된 제재입니다.')
      sanction.revokedAt = serverNow()
    }
    return ok(toSanctionResponse(sanction))
  }),
]

export const adminHandlers = [...productHandlers, ...eventAdminHandlers, ...memberHandlers, ...chatHandlers]
