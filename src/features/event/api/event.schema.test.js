import { describe, expect, it } from 'vitest'
import { eventPageSchema, upcomingEventSchema } from './event.schema'

// 지금 백엔드 EventSummaryResponse 그대로
const RESPONSE = {
  eventId: '3f2b8c1e-5a47-4d09-9b6e-7c1d2e3f4a5b',
  price: 1000,
  openAt: '2026-12-04T12:00:00',
  closeAt: '2026-12-04T12:30:00',
  status: 'OPEN',
}
const EVENT = {
  eventId: RESPONSE.eventId,
  price: 1000,
  openAt: Date.UTC(2026, 11, 4, 3, 0),
  closeAt: Date.UTC(2026, 11, 4, 3, 30),
}

describe('upcomingEventSchema (GET /events/upcoming 응답 → 이벤트)', () => {
  it('타임존 없는 시각을 한국 시간으로 읽고, 늘 OPEN인 status는 내보내지 않는다', () => {
    expect(upcomingEventSchema.parse(RESPONSE)).toEqual(EVENT)
  })

  it('백엔드가 오프셋을 붙이기 시작하면 그 오프셋을 따른다 (협의 5)', () => {
    const event = upcomingEventSchema.parse({
      ...RESPONSE,
      openAt: '2026-12-04T03:00:00Z',
      closeAt: '2026-12-04T12:30:00+09:00',
    })
    expect(event).toEqual(EVENT)
  })

  it('열릴 이벤트가 없으면(data 없음) null이다', () => {
    expect(upcomingEventSchema.parse(undefined)).toBeNull()
    expect(upcomingEventSchema.parse(null)).toBeNull()
  })

  it.each([
    ['시각이 아닌 오픈 시각', { openAt: 'abc' }],
    ['없는 마감 시각', { closeAt: undefined }],
    ['빈 eventId', { eventId: '' }],
    ['숫자가 아닌 가격', { price: '1000' }],
  ])('%s이면 실패한다', (_, patch) => {
    expect(upcomingEventSchema.safeParse({ ...RESPONSE, ...patch }).success).toBe(false)
  })
})

describe('eventPageSchema (GET /events 응답 → 이벤트 페이지)', () => {
  it('{ items, page, hasNext }로 바꾼다', () => {
    const page = { content: [RESPONSE], page: 0, size: 20, totalElements: 21, totalPages: 2, hasNext: true }
    expect(eventPageSchema.parse(page)).toEqual({ items: [EVENT], page: 0, hasNext: true })
  })
})
