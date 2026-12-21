import { computed, onScopeDispose, toValue, watch } from 'vue'
import { useServerNow } from '@/shared/lib/server-time'
import { useUpcomingEventQuery, useUpcomingEventResultQuery } from '../api/event.queries'
import { EVENT_PHASE, eventErrorMessage, getEventPhase } from '../model/event.model'

// 마감되면 다음 이벤트를 묻기 전에 5~10초 기다린다. 화면을 켜 둔 모두가 마감 순간 한꺼번에 묻지 않게 하고,
// 서버 시계가 조금 늦어 아직 같은 이벤트를 주는 경우도 넘긴다.
const NEXT_EVENT_DELAY_MS = 5_000
const NEXT_EVENT_JITTER_MS = 5_000

// 진행 중에 수량을 다시 불러오는 간격은 10~15초. 화면마다 달라서 오픈을 기다리던 모두가 한꺼번에 묻지 않는다.
const STOCK_REFRESH_MS = 10_000
const STOCK_REFRESH_JITTER_MS = 5_000

/**
 * 홈 위쪽의 이벤트: 진행 중이거나 다음에 열릴 이벤트와 지금 단계. 단계는 1초마다 다시 계산한다.
 * 마감되면 다음 이벤트가 올 때까지 가끔 다시 불러온다.
 * 상품 이름과 수량은 로그인한 회원만 볼 수 있다. 오픈 순간에 요청이 몰리지 않게 오픈 전에 미리 불러 두고,
 * 진행 중에는 품절이 확정될 때까지 가끔 다시 불러온다. 수량을 모르면 단계를 시각으로만 정한다.
 * @param {{ loggedIn?: import('vue').MaybeRefOrGetter<boolean> }} [options]
 * @returns {{ event, phase, productName, now, loading, errorMessage, retry, refreshStock }}
 *   event: 이벤트 또는 null (불러오는 중이거나 열릴 이벤트가 없음). phase: EVENT_PHASE 값, event가 없으면 null
 *   productName: 상품 이름 또는 null (로그인하지 않았거나 아직 모름)
 *   refreshStock: 수량을 바로 다시 불러온다 (주문이 품절로 실패했을 때)
 */
export function useUpcomingEvent({ loggedIn = false } = {}) {
  const query = useUpcomingEventQuery()
  const now = useServerNow()

  const event = computed(() => query.data.value ?? null)
  const eventId = computed(() => event.value?.eventId ?? null)
  const stockRefreshMs = STOCK_REFRESH_MS + Math.random() * STOCK_REFRESH_JITTER_MS
  const stockInterval = computed(() =>
    event.value && getEventPhase(event.value, now.value) === EVENT_PHASE.OPEN ? stockRefreshMs : false,
  )
  const resultQuery = useUpcomingEventResultQuery(eventId, loggedIn, stockInterval)
  const result = computed(() => (toValue(loggedIn) ? (resultQuery.data.value ?? null) : null))
  const productName = computed(() => result.value?.productName ?? null)
  const phase = computed(() => (event.value ? getEventPhase({ ...result.value, ...event.value }, now.value) : null))
  // 이미 보여 주는 이벤트가 있으면, 뒤에서 다시 불러오다 실패해도 화면을 오류로 바꾸지 않는다.
  const errorMessage = computed(() => (query.isLoadingError.value ? eventErrorMessage(query.error.value) : null))

  let timer
  watch([phase, query.dataUpdatedAt], () => {
    clearTimeout(timer)
    if (phase.value !== EVENT_PHASE.CLOSED) return
    timer = setTimeout(() => query.refetch(), NEXT_EVENT_DELAY_MS + Math.random() * NEXT_EVENT_JITTER_MS)
  })
  onScopeDispose(() => clearTimeout(timer))

  function refreshStock() {
    if (toValue(loggedIn) && eventId.value) resultQuery.refetch()
  }

  return {
    event,
    phase,
    productName,
    now,
    loading: query.isLoading,
    errorMessage,
    retry: () => query.refetch(),
    refreshStock,
  }
}
