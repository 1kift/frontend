import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { isEventNotFound, isSoldOut } from '../model/event.model'
import { getEventResult, getEvents, getEventSchedule, getUpcomingEvent } from './event.api'

const DETAIL_RETRY_COUNT = 2

/** 로그인이 필요하거나(401) 없는 이벤트는 다시 불러도 같다. */
function shouldRetryDetail(failureCount, error) {
  return error.status !== 401 && !isEventNotFound(error) && failureCount < DETAIL_RETRY_COUNT
}

/**
 * 이벤트 한 건의 상품, 수량, 당첨자 (로그인 필요). 화면에서는 useEventDetail을 쓴다.
 * @param eventId 이벤트 ID (ref나 getter)
 * @param refetchInterval 다시 불러올 간격 ms 또는 false (ref)
 */
export function useEventResultQuery(eventId, refetchInterval) {
  return useQuery({
    queryKey: ['event', 'result', eventId],
    queryFn: ({ signal }) => getEventResult(toValue(eventId), { signal }),
    retry: shouldRetryDetail,
    refetchInterval,
    // 화면을 떠나면 바로 버린다. 같은 탭에서 다른 사람이 로그인했을 때 이전 사람의 "내 당첨"이 보이면 안 된다.
    gcTime: 0,
  })
}

/** 이벤트 한 건의 오픈·마감 시각. 화면에서는 useEventDetail을 쓴다. @param eventId 이벤트 ID (ref나 getter) */
export function useEventScheduleQuery(eventId) {
  return useQuery({
    queryKey: ['event', 'schedule', eventId],
    queryFn: ({ signal }) => getEventSchedule(toValue(eventId), { signal }),
    retry: shouldRetryDetail,
  })
}

/** 홈 위쪽의 이벤트 한 건. 진행 중이거나 열릴 이벤트가 없으면 data가 null이다. */
export function useUpcomingEventQuery() {
  return useQuery({
    queryKey: ['event', 'upcoming'],
    queryFn: ({ signal }) => getUpcomingEvent({ signal }),
  })
}

/**
 * 홈 위쪽 이벤트의 상품 이름과 수량 (로그인 필요). 없어도 홈은 볼 수 있어서, 401이어도 로그인 화면으로 보내지 않는다.
 * 품절이 확정됐거나 다시 물어도 같은 실패(401, 없는 이벤트)면 되풀이해서 부르지 않는다. 화면에서는 useUpcomingEvent를 쓴다.
 * @param eventId 이벤트 ID 또는 null (ref나 getter)
 * @param loggedIn 로그인했는지 (ref나 getter)
 * @param refetchInterval 다시 불러올 간격 ms 또는 false (ref)
 */
export function useUpcomingEventResultQuery(eventId, loggedIn, refetchInterval) {
  return useQuery({
    queryKey: ['event', 'upcoming-result', eventId],
    queryFn: ({ signal }) => getEventResult(toValue(eventId), { signal, handleUnauthorized: false }),
    enabled: computed(() => Boolean(toValue(eventId)) && toValue(loggedIn)),
    retry: shouldRetryDetail,
    refetchInterval: computed(() => {
      const interval = toValue(refetchInterval)
      return ({ state: { data, error } }) => {
        const settled = (data && isSoldOut(data)) || error?.status === 401 || isEventNotFound(error)
        return settled ? false : interval
      }
    }),
    gcTime: 0, // useEventResultQuery와 같은 이유
  })
}

/** 전체 이벤트 목록. data는 이벤트 배열이고, 다음 페이지는 fetchNextPage로 이어 붙인다. */
export function useEventListQuery() {
  return useInfiniteQuery({
    queryKey: ['event', 'list'],
    queryFn: ({ pageParam, signal }) => getEvents({ page: pageParam, signal }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    select: (data) => data.pages.flatMap((page) => page.items),
  })
}
