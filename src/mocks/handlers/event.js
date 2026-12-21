// event 파트의 가짜 응답. 지금 백엔드(EventController)와 같게 유지한다 (docs/API.md "이벤트").
// 상품 이름과 남은 수량은 공개 응답(목록, 다음 이벤트)에 없고, 로그인한 회원용 결과 응답에만 있다 (협의 13).
import { http, HttpResponse } from 'msw'
import { serverNow } from '@/shared/lib/server-time'

const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const KOREA_OFFSET_MS = 9 * HOUR

// 백엔드 시각은 초 단위로 등록된다. 앱을 연 때를 기준으로 잡아 카운트다운이 끝나고 열리는 것까지 볼 수 있다.
const startedAt = Math.ceil(serverNow() / SECOND) * SECOND

/** 시작 시각이 빠른 순. 끝난 이벤트, 앱을 열고 30초 뒤 열리는 이벤트, 2시간 뒤 열리는 이벤트 */
export const MOCK_EVENTS = Object.freeze([
  {
    eventId: '11111111-1111-4111-8111-111111111110',
    price: 1000,
    openAt: startedAt - 24 * HOUR,
    closeAt: startedAt - 23 * HOUR,
  },
  {
    eventId: '11111111-1111-4111-8111-111111111111',
    price: 1000,
    openAt: startedAt + 30 * SECOND,
    closeAt: startedAt + 30 * MINUTE,
  },
  {
    eventId: '11111111-1111-4111-8111-111111111112',
    price: 1000,
    openAt: startedAt + 2 * HOUR,
    closeAt: startedAt + 3 * HOUR,
  },
])

/** epoch ms → 백엔드처럼 타임존 없는 한국 시간 문자열 */
function toLocalDateTime(ms) {
  return new Date(ms + KOREA_OFFSET_MS).toISOString().slice(0, 19)
}

function toResponse(event) {
  return {
    ...event,
    openAt: toLocalDateTime(event.openAt),
    closeAt: toLocalDateTime(event.closeAt),
    status: 'OPEN', // 시각이 지나도 바뀌지 않는다
  }
}

const TOTAL_STOCK = 10
const MOCK_WINNERS = [
  { nickname: '커피좋아', mine: false },
  { nickname: '나는당첨', mine: true },
  { nickname: '천원의행복', mine: false },
]

const ALL_WINNERS = Array.from(
  { length: TOTAL_STOCK },
  (_, index) => MOCK_WINNERS[index] ?? { nickname: `회원${index + 1}`, mine: false },
)

/**
 * 수량 상태를 볼 수 있게, 앱을 열고 30초 뒤 열리는 이벤트는 시간에 따라 바뀐다.
 * 오픈 1~2분: 모두 결제 중 (그 뒤 수량이 돌아온다) / 마감 5분 전부터: 품절
 */
function getStock(event, now) {
  if (now < event.openAt) return { winners: [], remainingStock: TOTAL_STOCK }
  if (event === MOCK_EVENTS[1]) {
    if (now >= event.closeAt - 5 * MINUTE) return { winners: ALL_WINNERS, remainingStock: 0 }
    if (now >= event.openAt + MINUTE && now < event.openAt + 2 * MINUTE) {
      return { winners: MOCK_WINNERS, remainingStock: 0 }
    }
  }
  return { winners: MOCK_WINNERS, remainingStock: TOTAL_STOCK - MOCK_WINNERS.length }
}

/** 이벤트 결과. 백엔드는 시각을 확인하지 않아서 오픈 전이나 진행 중에도 답한다. 오픈·마감 시각은 주지 않는다. */
function toResultResponse(event, now) {
  const { winners, remainingStock } = getStock(event, now)
  return {
    eventId: event.eventId,
    productName: '아메리카노',
    price: event.price,
    totalStock: TOTAL_STOCK,
    remainingStock,
    winners: winners.map((winner, index) => ({
      ...winner,
      wonAt: toLocalDateTime(event.openAt + (index + 1) * SECOND),
    })),
  }
}

export const eventHandlers = [
  // 이벤트 결과 (로그인한 회원). 목록에 없는 eventId면 404.
  http.get('*/api/v1/events/:eventId/result', ({ params }) => {
    const event = MOCK_EVENTS.find((item) => item.eventId === params.eventId)
    if (!event) {
      return HttpResponse.json(
        { success: false, error: { code: 'EVENT_NOT_FOUND', message: '이벤트를 찾을 수 없습니다.', errors: [] } },
        { status: 404 },
      )
    }
    return HttpResponse.json({ success: true, data: toResultResponse(event, serverNow()) })
  }),

  // 진행 중인 이벤트, 없으면 가장 빨리 시작할 이벤트, 둘 다 없으면 data 없음.
  // 시작 시각 순이라 아직 끝나지 않은 첫 이벤트가 그것이다.
  http.get('*/api/v1/events/upcoming', () => {
    const now = serverNow()
    const event = MOCK_EVENTS.find((item) => now < item.closeAt)
    return HttpResponse.json(event ? { success: true, data: toResponse(event) } : { success: true })
  }),

  // 목록. 끝난 이벤트도 포함한다.
  http.get('*/api/v1/events', ({ request }) => {
    const params = new URL(request.url).searchParams
    const page = Number(params.get('page') ?? 0)
    const size = Number(params.get('size') ?? 20)
    const end = (page + 1) * size
    return HttpResponse.json({
      success: true,
      data: {
        content: MOCK_EVENTS.slice(page * size, end).map(toResponse),
        page,
        size,
        totalElements: MOCK_EVENTS.length,
        totalPages: Math.ceil(MOCK_EVENTS.length / size),
        hasNext: end < MOCK_EVENTS.length,
      },
    })
  }),
]
