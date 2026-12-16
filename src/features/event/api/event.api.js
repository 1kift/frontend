// 이벤트 API. 둘 다 로그인 없이 부를 수 있다 (docs/API.md "이벤트")
import { request } from '@/shared/api/http'
import { eventPageSchema, upcomingEventSchema } from './event.schema'

const PAGE_SIZE = 20

/** 진행 중인 이벤트, 없으면 가장 빨리 시작할 이벤트. 둘 다 없으면 null. */
export function getUpcomingEvent({ signal } = {}) {
  return request('/api/v1/events/upcoming', upcomingEventSchema, { signal })
}

/** 전체 이벤트 (끝난 이벤트 포함, 시작 시각이 빠른 순). page는 0부터. */
export function getEvents({ page = 0, signal } = {}) {
  return request(`/api/v1/events?page=${page}&size=${PAGE_SIZE}`, eventPageSchema, { signal })
}
