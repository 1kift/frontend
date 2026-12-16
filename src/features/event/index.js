// event: 홈의 다음 이벤트와 이벤트 목록, 서버 시각 기준 이벤트 단계(예정·진행 중·마감)
// 바깥에 공개할 것만 여기서 export한다 (docs/ARCHITECTURE.md 3-4).
//
// 이벤트: { eventId: string, price: number, openAt: number, closeAt: number } (시각은 epoch ms)
//
// EVENT_PHASE: { SCHEDULED: 'scheduled', OPEN: 'open', SOLD_OUT: 'soldOut', CLOSED: 'closed' }
// getEventPhase(event, now) → EVENT_PHASE 값. 표시용이다. 남은 수량을 몰라서 SOLD_OUT은 주지 않는다.
// eventErrorMessage(error) → 불러오지 못했을 때의 화면 문구
export { EVENT_PHASE, eventErrorMessage, getEventPhase } from './model/event.model'

// useUpcomingEventQuery() → vue-query 결과. data: 이벤트 | null (진행 중이거나 열릴 이벤트가 없음)
// useEventListQuery() → vue-query 무한 조회 결과. data: 이벤트[] (끝난 이벤트 포함, 시작 시각이 빠른 순)
export { useEventListQuery, useUpcomingEventQuery } from './api/event.queries'
