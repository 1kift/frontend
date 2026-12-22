// event: 홈의 다음 이벤트와 이벤트 목록, 서버 시각 기준 이벤트 단계(예정·진행 중·마감)
// 바깥에 공개할 것만 여기서 export한다 (docs/ARCHITECTURE.md 3-4).
//
// 이벤트: { eventId: string, price: number, openAt: number, closeAt: number } (시각은 epoch ms)
//
// EVENT_PHASE: { SCHEDULED: 'scheduled', OPEN: 'open', ALL_RESERVED: 'allReserved', SOLD_OUT: 'soldOut', CLOSED: 'closed' }
//   ALL_RESERVED: 남은 수량은 없지만 결제가 다 끝나지 않아 다시 살 수 있다. SOLD_OUT: 모두 결제까지 끝났다.
// getEventPhase(event, now) → EVENT_PHASE 값. 표시용이다.
//   이벤트에 수량(totalStock, remainingStock, winners)이 없으면 ALL_RESERVED와 SOLD_OUT은 주지 않는다.
// eventErrorMessage(error) → 불러오지 못했을 때의 화면 문구
export { EVENT_PHASE, eventErrorMessage, getEventPhase } from './model/event.model'

// useUpcomingEventQuery() → vue-query 결과. data: 이벤트 | null (진행 중이거나 열릴 이벤트가 없음)
// useEventListQuery() → vue-query 무한 조회 결과. data: 이벤트[] (끝난 이벤트 포함, 시작 시각이 빠른 순)
export { useEventListQuery, useUpcomingEventQuery } from './api/event.queries'

// ── 홈 화면 (pages/EventListPage.vue)
//
// useUpcomingEvent({ loggedIn: ref나 getter, 기본 false })
//   → { event, phase, productName, now, loading, errorMessage, retry, refreshStock }
//   event: ComputedRef<이벤트 | null>, phase: ComputedRef<EVENT_PHASE 값 | null>, now: Ref<number>
//   productName: ComputedRef<string | null>  로그인하지 않았거나 아직 모르면 null
//   refreshStock(): 수량을 바로 다시 불러온다 (주문이 품절로 실패했을 때). 로그인하지 않았으면 아무것도 하지 않는다
//   단계는 1초마다 바뀌고, 마감되면 다음 이벤트를 스스로 불러온다.
//   로그인했으면 진행 중에 10~15초마다 수량을 다시 불러와 ALL_RESERVED와 SOLD_OUT도 준다.
//
// EventFeature
//   props: event (Object, required), phase (String, required, EVENT_PHASE 값), now (Number, required),
//          productName (String, default null. 오픈부터 마감까지 제목이 된다)
//   slots: action (구매 버튼 자리)
//
// EventList
//   props: events (Array, required), now (Number, required)
//
// EventNotice: 구매 전 안내(필독). props 없음
export { useUpcomingEvent } from './composables/useUpcomingEvent'
export { default as EventFeature } from './components/EventFeature.vue'
export { default as EventList } from './components/EventList.vue'
export { default as EventNotice } from './components/EventNotice.vue'

// ── 상세 화면 (pages/EventDetailPage.vue). 로그인이 필요하다.
//
// 이벤트 상세: { eventId, productName, price, totalStock, remainingStock, winners: { nickname, mine }[], openAt, closeAt }
//
// useEventDetail(eventId: ref나 getter) → { event, phase, now, loading, notFound, errorMessage, retry }
//   event: ComputedRef<이벤트 상세 | null>, phase: ComputedRef<EVENT_PHASE 값 | null>, now: Ref<number>
//   notFound: 없는 이벤트라 다시 시도해도 소용없다
//
// EventDetail
//   props: event (Object, required), phase (String, required, EVENT_PHASE 값), now (Number, required)
export { useEventDetail } from './composables/useEventDetail'
export { default as EventDetail } from './components/EventDetail.vue'
