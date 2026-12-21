import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MOCK_EVENTS } from '@/mocks/handlers/event'
import { server } from '@/mocks/server'
import { getEventResult, getEvents, getEventSchedule, getUpcomingEvent } from './event.api'

const [ENDED, FIRST, SECOND] = MOCK_EVENTS

/** 시계만 멈춘다. 타이머까지 멈추면 요청이 끝나지 않는다. */
function setNow(now) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(now)
}

afterEach(() => {
  vi.useRealTimers()
})

describe('getUpcomingEvent (GET /api/v1/events/upcoming)', () => {
  it('가짜 응답: 진행 중인 이벤트가 없으면 가장 빨리 시작할 이벤트', async () => {
    setNow(FIRST.openAt - 1_000)
    expect(await getUpcomingEvent()).toEqual(FIRST)
  })

  it('가짜 응답: 진행 중인 이벤트가 있으면 그 이벤트, 마감되면 다음 이벤트', async () => {
    setNow(FIRST.openAt)
    expect(await getUpcomingEvent()).toEqual(FIRST)
    setNow(FIRST.closeAt)
    expect(await getUpcomingEvent()).toEqual(SECOND)
  })

  it('가짜 응답: 모두 끝났으면 null', async () => {
    setNow(SECOND.closeAt)
    expect(await getUpcomingEvent()).toBeNull()
  })

  it('서버 오류면 ApiError', async () => {
    server.use(
      http.get('*/api/v1/events/upcoming', () =>
        HttpResponse.json({ success: false, error: { code: 'INTERNAL_ERROR', message: '', errors: [] } }, { status: 500 }),
      ),
    )
    await expect(getUpcomingEvent()).rejects.toMatchObject({ status: 500, code: 'INTERNAL_ERROR' })
  })
})

describe('getEventResult (GET /api/v1/events/{eventId}/result)', () => {
  it('가짜 응답: 오픈 전에는 당첨자가 없고, 오픈 뒤에는 당첨자만큼 수량이 줄어 있다', async () => {
    setNow(FIRST.openAt - 1_000)
    expect(await getEventResult(FIRST.eventId)).toMatchObject({ totalStock: 10, remainingStock: 10, winners: [] })
    setNow(FIRST.openAt)
    const result = await getEventResult(FIRST.eventId)
    expect(result).toMatchObject({ eventId: FIRST.eventId, productName: '아메리카노', price: 1000, remainingStock: 7 })
    expect(result.winners).toHaveLength(3)
  })

  it('가짜 응답: 오픈 1~2분에는 모두 결제 중이고, 마감 5분 전부터 품절이다', async () => {
    const stockAt = async (now) => {
      setNow(now)
      const { remainingStock, winners } = await getEventResult(FIRST.eventId)
      return [remainingStock, winners.length]
    }
    expect(await stockAt(FIRST.openAt + 60_000)).toEqual([0, 3])
    expect(await stockAt(FIRST.openAt + 120_000)).toEqual([7, 3])
    expect(await stockAt(FIRST.closeAt - 5 * 60_000)).toEqual([0, 10])
    expect(await stockAt(FIRST.closeAt)).toEqual([0, 10])
  })

  it('없는 이벤트면 404 ApiError', async () => {
    await expect(getEventResult('없는/이벤트')).rejects.toMatchObject({ status: 404, code: 'EVENT_NOT_FOUND' })
  })
})

describe('getEventSchedule (목록에서 이벤트 한 건의 시각 찾기)', () => {
  it('찾을 때까지만 다음 페이지를 부른다', async () => {
    const pages = []
    server.use(
      http.get('*/api/v1/events', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'))
        pages.push(page)
        const event = {
          eventId: `event-${page}`,
          price: 1000,
          openAt: '2026-12-04T12:00:00',
          closeAt: '2026-12-04T12:30:00',
        }
        return HttpResponse.json({ success: true, data: { content: [event], page, hasNext: page < 5 } })
      }),
    )
    expect(await getEventSchedule('event-1')).toMatchObject({ eventId: 'event-1', openAt: Date.UTC(2026, 11, 4, 3, 0) })
    expect(pages).toEqual([0, 1])
  })

  it('끝까지 없으면 없는 이벤트와 같은 오류다', async () => {
    await expect(getEventSchedule('없는-이벤트')).rejects.toMatchObject({ status: 404, code: 'EVENT_NOT_FOUND' })
  })
})

describe('getEvents (GET /api/v1/events)', () => {
  it('가짜 응답: 끝난 이벤트도 포함해 시작 시각이 빠른 순으로 준다', async () => {
    expect(await getEvents()).toEqual({ items: [ENDED, FIRST, SECOND], page: 0, hasNext: false })
  })

  it('페이지 번호를 보낸다', async () => {
    let query
    server.use(
      http.get('*/api/v1/events', ({ request }) => {
        query = Object.fromEntries(new URL(request.url).searchParams)
        return HttpResponse.json({ success: true, data: { content: [], page: 2, hasNext: false } })
      }),
    )
    await getEvents({ page: 2 })
    expect(query).toEqual({ page: '2', size: '20' })
  })
})
