import { computed, onScopeDispose, toValue, watch } from 'vue'
import { useServerNow } from '@/shared/lib/server-time'
import { useEventProductNameQuery, useUpcomingEventQuery } from '../api/event.queries'
import { EVENT_PHASE, eventErrorMessage, getEventPhase } from '../model/event.model'

// 마감되면 다음 이벤트를 묻기 전에 5~10초 기다린다. 화면을 켜 둔 모두가 마감 순간 한꺼번에 묻지 않게 하고,
// 서버 시계가 조금 늦어 아직 같은 이벤트를 주는 경우도 넘긴다.
const NEXT_EVENT_DELAY_MS = 5_000
const NEXT_EVENT_JITTER_MS = 5_000

/**
 * 홈 위쪽의 이벤트: 진행 중이거나 다음에 열릴 이벤트와 지금 단계. 단계는 1초마다 다시 계산한다.
 * 마감되면 다음 이벤트가 올 때까지 가끔 다시 불러온다.
 * 상품 이름은 로그인한 회원만 볼 수 있다. 오픈 순간에 요청이 몰리지 않게 단계와 상관없이 미리 불러 둔다.
 * @param {{ loggedIn?: import('vue').MaybeRefOrGetter<boolean> }} [options]
 * @returns {{ event, phase, productName, now, loading, errorMessage, retry }}
 *   event: 이벤트 또는 null (불러오는 중이거나 열릴 이벤트가 없음). phase: EVENT_PHASE 값, event가 없으면 null
 *   productName: 상품 이름 또는 null (로그인하지 않았거나 아직 모름)
 */
export function useUpcomingEvent({ loggedIn = false } = {}) {
  const query = useUpcomingEventQuery()
  const now = useServerNow()

  const event = computed(() => query.data.value ?? null)
  const phase = computed(() => (event.value ? getEventPhase(event.value, now.value) : null))
  const eventId = computed(() => event.value?.eventId ?? null)
  const nameQuery = useEventProductNameQuery(eventId, loggedIn)
  const productName = computed(() => (toValue(loggedIn) ? (nameQuery.data.value ?? null) : null))
  // 이미 보여 주는 이벤트가 있으면, 뒤에서 다시 불러오다 실패해도 화면을 오류로 바꾸지 않는다.
  const errorMessage = computed(() => (query.isLoadingError.value ? eventErrorMessage(query.error.value) : null))

  let timer
  watch([phase, query.dataUpdatedAt], () => {
    clearTimeout(timer)
    if (phase.value !== EVENT_PHASE.CLOSED) return
    timer = setTimeout(() => query.refetch(), NEXT_EVENT_DELAY_MS + Math.random() * NEXT_EVENT_JITTER_MS)
  })
  onScopeDispose(() => clearTimeout(timer))

  return { event, phase, productName, now, loading: query.isLoading, errorMessage, retry: () => query.refetch() }
}
