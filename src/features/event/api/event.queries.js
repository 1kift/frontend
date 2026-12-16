import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { getEvents, getUpcomingEvent } from './event.api'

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
