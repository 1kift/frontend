import { computed } from 'vue'
import { useServerNow } from '@/shared/lib/server-time'
import { useEventResultQuery, useEventScheduleQuery } from '../api/event.queries'
import { eventErrorMessage, getEventPhase, isEventNotFound, isEventResultChanging } from '../model/event.model'

// 수량과 당첨자를 다시 불러오는 간격은 10~15초. 화면마다 달라서 오픈을 기다리던 모두가 한꺼번에 묻지 않는다.
const REFRESH_MS = 10_000
const REFRESH_JITTER_MS = 5_000

/**
 * 상세 화면의 이벤트 한 건 (로그인 필요). 결과 응답(상품, 수량, 당첨자)에 목록의 오픈·마감 시각을 합친다.
 * 단계는 1초마다 다시 계산하고, 오픈부터 마감 2분 뒤까지는 수량과 당첨자를 가끔 다시 불러온다.
 * @param eventId 이벤트 ID (ref나 getter)
 * @returns {{ event, phase, now, loading, notFound, errorMessage, retry }}
 *   event: 이벤트 또는 null (불러오는 중이거나 실패). phase: EVENT_PHASE 값, event가 없으면 null
 */
export function useEventDetail(eventId) {
  const now = useServerNow()
  const refreshMs = REFRESH_MS + Math.random() * REFRESH_JITTER_MS

  const schedule = useEventScheduleQuery(eventId)
  const refetchInterval = computed(() =>
    schedule.data.value && isEventResultChanging(schedule.data.value, now.value) ? refreshMs : false,
  )
  const result = useEventResultQuery(eventId, refetchInterval)

  const event = computed(() => {
    if (!schedule.data.value || !result.data.value) return null
    const { openAt, closeAt } = schedule.data.value
    return { ...result.data.value, openAt, closeAt }
  })
  const phase = computed(() => (event.value ? getEventPhase(event.value, now.value) : null))

  // 이미 보여 주는 이벤트가 있으면, 뒤에서 다시 불러오다 실패해도 화면을 오류로 바꾸지 않는다.
  const failed = computed(() => [result, schedule].filter((query) => query.isLoadingError.value))
  const error = computed(() => failed.value[0]?.error.value ?? null)
  const errorMessage = computed(() => (error.value ? eventErrorMessage(error.value) : null))
  const notFound = computed(() => isEventNotFound(error.value))
  const loading = computed(() => !error.value && !event.value)

  function retry() {
    failed.value.forEach((query) => query.refetch())
  }

  return { event, phase, now, loading, notFound, errorMessage, retry }
}
