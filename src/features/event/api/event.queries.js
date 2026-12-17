import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { toValue } from 'vue'
import { isEventNotFound } from '../model/event.model'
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
