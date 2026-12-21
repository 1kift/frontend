// order 파트의 가짜 응답. 지금 백엔드(OrderController)와 같게 유지한다 (docs/API.md "주문").
// 주문 만들기 요청은 { eventId: UUID } 하나다. 아래 MOCK_EVENT_ID 말고는 어떤 UUID든 주문이 만들어진다.
// 같은 이벤트에 또 주문하면, 앞 주문의 결제 기한이 남아 있는 동안 409 ALREADY_ORDERED다.
import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { serverNow } from '@/shared/lib/server-time'

/** 주문 실패를 볼 수 있는 eventId */
export const MOCK_EVENT_ID = Object.freeze({
  NOT_FOUND: '00000000-0000-4000-8000-000000000404', // 없는 이벤트
  NOT_OPEN: '00000000-0000-4000-8000-000000000001', // 판매 시간이 아님
  SOLD_OUT: '00000000-0000-4000-8000-000000000002', // 품절
  PAID: '00000000-0000-4000-8000-000000000003', // 이미 주문해서 결제까지 함
  EXPIRING: '00000000-0000-4000-8000-000000000004', // 이미 주문했고, 결제 기한은 지났지만 서버가 아직 정리하지 않음
  BUSY: '00000000-0000-4000-8000-000000000503', // 요청이 몰림
})

const eventIdSchema = z.guid() // UUID 모양만 본다

const FAILURES = {
  [MOCK_EVENT_ID.NOT_FOUND]: [404, 'EVENT_NOT_FOUND', '이벤트를 찾을 수 없습니다.'],
  [MOCK_EVENT_ID.NOT_OPEN]: [409, 'EVENT_NOT_OPEN', '판매 시간이 아닙니다.'],
  [MOCK_EVENT_ID.SOLD_OUT]: [409, 'OUT_OF_STOCK', '재고가 없습니다.'],
  [MOCK_EVENT_ID.BUSY]: [503, 'ORDER_LOCK_TIMEOUT', '주문을 처리하지 못했습니다.'],
}

/**
 * 결제 전 확인에서 특별하게 답하는 주문 번호. 이 밖의 주문 번호는 처음 만들거나 조회한 때부터 1분 동안 결제할 수 있다.
 */
export const MOCK_ORDER_NO = Object.freeze({
  EXPIRED: 'expired', // 결제 시간이 지남 (payment의 결제 준비도 이 번호에 409로 답한다)
  PAID: 'order-mock-paid', // 이미 결제함
  REFUNDED: 'order-mock-refunded', // 결제됐지만 서버가 환불함
  PENDING_PAYMENT: 'order-mock-pending', // 결제창을 연 적이 있음 (pendingPaymentId)
  NOT_FOUND: 'order-mock-404', // 없는 주문, 남의 주문
})

const FINAL_STATUS = {
  [MOCK_ORDER_NO.EXPIRED]: 'EXPIRED',
  [MOCK_ORDER_NO.PAID]: 'PAID',
  [MOCK_ORDER_NO.REFUNDED]: 'REFUNDED',
}

const EXPIRE_MS = 60_000
const KOREA_OFFSET_MS = 9 * 60 * 60_000
const orderedAtByOrderNo = new Map()

/** 주문을 만든 시각. 처음 보는 번호면 지금 만든 것으로 친다 (새로고침하면 기록이 사라진다). */
function getOrderedAt(orderNo) {
  if (!orderedAtByOrderNo.has(orderNo)) orderedAtByOrderNo.set(orderNo, serverNow())
  return orderedAtByOrderNo.get(orderNo)
}

/** 주문의 시각과 상태. 이미 끝난 주문은 2분 전에 만든 것으로 본다. */
function getOrderState(orderNo, now) {
  const finalStatus = FINAL_STATUS[orderNo]
  const orderedAt = finalStatus ? now - 2 * EXPIRE_MS : getOrderedAt(orderNo)
  const expiredAt = orderedAt + EXPIRE_MS
  const displayStatus = finalStatus ?? (now < expiredAt ? 'AWAITING_PAYMENT' : 'EXPIRED')
  return { orderedAt, expiredAt, displayStatus, payable: displayStatus === 'AWAITING_PAYMENT' }
}

const orderNoByEventId = new Map([
  [MOCK_EVENT_ID.PAID, MOCK_ORDER_NO.PAID],
  [MOCK_EVENT_ID.EXPIRING, MOCK_ORDER_NO.EXPIRED],
])

/** 이 이벤트에 이미 있는 유효한 주문. 새로 만든 주문은 기한이 지나면 서버가 바로 정리한 것으로 친다. */
function findExistingOrder(eventId) {
  const orderNo = orderNoByEventId.get(eventId)
  if (!orderNo) return null
  const { displayStatus, payable, expiredAt } = getOrderState(orderNo, serverNow())
  if (!payable && !FINAL_STATUS[orderNo]) return null
  return { orderNo, displayStatus, payable, expiredAt: toLocalDateTime(expiredAt) }
}

/** epoch ms → 백엔드처럼 타임존 없는 한국 시간 문자열 */
function toLocalDateTime(ms) {
  return new Date(ms + KOREA_OFFSET_MS).toISOString().replace('Z', '')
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
    const existingOrder = findExistingOrder(eventId)
    if (existingOrder) {
      // 이 실패만 data가 함께 온다.
      return HttpResponse.json(
        { success: false, data: existingOrder, error: { code: 'ALREADY_ORDERED', message: '이미 주문한 이벤트입니다.' } },
        { status: 409 },
      )
    }
    sequence += 1
    const orderNo = `order-mock-${sequence}`
    orderNoByEventId.set(eventId, orderNo)
    return HttpResponse.json(
      {
        success: true,
        data: {
          orderNo,
          status: 'PENDING',
          totalPrice: 1000,
          // 백엔드처럼 오프셋이 없어서 화면은 이 값을 쓰지 않는다 (협의 5·12).
          expiredAt: toLocalDateTime(getOrderedAt(orderNo) + EXPIRE_MS),
        },
      },
      { status: 201 },
    )
  }),

  // 내 주문 목록 (최신순). 이번에 만들거나 조회한 주문과, 끝난 주문 세 가지가 있다.
  http.get('*/api/v1/orders', ({ request }) => {
    const params = new URL(request.url).searchParams
    const page = Number(params.get('page') ?? 0)
    const size = Number(params.get('size') ?? 10)
    const now = serverNow()
    const orders = [...new Set([...[...orderedAtByOrderNo.keys()].reverse(), ...Object.keys(FINAL_STATUS)])]
      .map((orderNo) => ({ orderNo, ...getOrderState(orderNo, now) }))
      .sort((a, b) => b.orderedAt - a.orderedAt)
    const end = (page + 1) * size
    return HttpResponse.json({
      success: true,
      data: {
        content: orders.slice(page * size, end).map((order) => ({
          orderNo: order.orderNo,
          productName: '아메리카노',
          quantity: 1,
          totalPrice: 1000,
          displayStatus: order.displayStatus,
          payable: order.payable,
          orderedAt: toLocalDateTime(order.orderedAt),
          expiredAt: toLocalDateTime(order.expiredAt),
        })),
        page,
        size,
        totalElements: orders.length,
        totalPages: Math.ceil(orders.length / size),
        hasNext: end < orders.length,
      },
    })
  }),

  // 결제 전 확인. 만료되거나 결제된 주문도 200이다.
  http.get('*/api/v1/orders/:orderNo/checkout', ({ params }) => {
    const { orderNo } = params
    if (orderNo === MOCK_ORDER_NO.NOT_FOUND) return errorResponse(404, 'ORDER_NOT_FOUND', '주문을 찾을 수 없습니다.')
    const now = serverNow()
    const { orderedAt, expiredAt, displayStatus, payable } = getOrderState(orderNo, now)
    return HttpResponse.json({
      success: true,
      data: {
        orderNo,
        orderedAt: toLocalDateTime(orderedAt),
        productName: '아메리카노',
        unitPrice: 1000,
        quantity: 1,
        totalPrice: 1000,
        displayStatus,
        payable,
        expiredAt: toLocalDateTime(expiredAt),
        serverTime: toLocalDateTime(now),
        pendingPaymentId: payable && orderNo === MOCK_ORDER_NO.PENDING_PAYMENT ? `payment-${orderNo}` : null,
        // 가짜 구매자다. 백엔드처럼 휴대폰 번호 가운데를 가린다.
        buyer: { name: '홍길동', phone: '010-****-0000', email: 'buyer@example.com' },
      },
    })
  }),
]
