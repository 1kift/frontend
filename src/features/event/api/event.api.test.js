import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MOCK_EVENTS } from '@/mocks/handlers/event'
import { server } from '@/mocks/server'
import { getEvents, getUpcomingEvent } from './event.api'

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
