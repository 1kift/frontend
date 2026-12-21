// 이벤트 API (docs/API.md "이벤트"). 결과만 로그인이 필요하고 나머지는 로그인 없이 부를 수 있다.
import { ApiError } from '@/shared/api/errors'
import { request } from '@/shared/api/http'
import { eventPageSchema, eventResultSchema, upcomingEventSchema } from './event.schema'

const PAGE_SIZE = 20

/** 진행 중인 이벤트, 없으면 가장 빨리 시작할 이벤트. 둘 다 없으면 null. */
export function getUpcomingEvent({ signal } = {}) {
  return request('/api/v1/events/upcoming', upcomingEventSchema, { signal })
}

/** 전체 이벤트 (끝난 이벤트 포함, 시작 시각이 빠른 순). page는 0부터. */
export function getEvents({ page = 0, signal } = {}) {
  return request(`/api/v1/events?page=${page}&size=${PAGE_SIZE}`, eventPageSchema, { signal })
}

/**
 * 상품 이름, 수량, 당첨자. 로그인이 필요하고 오픈 전에도 응답이 온다.
 * handleUnauthorized가 false면 401이어도 로그인 화면으로 보내지 않는다.
 */
export function getEventResult(eventId, { signal, handleUnauthorized } = {}) {
  return request(`/api/v1/events/${encodeURIComponent(eventId)}/result`, eventResultSchema, {
    signal,
    handleUnauthorized,
  })
}

/**
 * 이벤트 한 건의 오픈·마감 시각. 결과 응답에 시각이 없고 사용자용 단건 API도 없어서 목록을 앞에서부터 찾는다.
 * 결과 응답에 시각이 생기면 이 함수를 지운다.
 */
export async function getEventSchedule(eventId, { signal } = {}) {
  let page = 0
  let hasNext = true
  while (hasNext) {
    const result = await getEvents({ page, signal })
    const event = result.items.find((item) => item.eventId === eventId)
    if (event) return event
    hasNext = result.hasNext
    page += 1
  }
  throw new ApiError({ code: 'EVENT_NOT_FOUND', status: 404 })
}
