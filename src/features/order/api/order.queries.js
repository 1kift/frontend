import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { useAuth } from '@/features/auth'
import { getOrderListRefetchInterval } from '../model/order.model'
import { createOrder, getOrderCheckout, getOrders } from './order.api'

const CHECKOUT_RETRY_COUNT = 2
const LIST_RETRY_COUNT = 2

/** 여러 페이지 → 주문 배열. 페이지를 넘기는 사이 새 주문이 생기면 같은 주문이 다음 페이지에 또 오므로 한 번만 남긴다. */
function mergePages(data) {
  const orders = data.pages.flatMap((page) => page.items)
  return [...new Map(orders.map((order) => [order.orderNo, order])).values()]
}

/** 내 주문 목록 (최신순). data는 주문 배열이고, 다음 페이지는 fetchNextPage로 이어 붙인다. */
export function useOrderListQuery() {
  const { session, isLoggedIn } = useAuth()
  return useInfiniteQuery({
    queryKey: ['order', 'list', session],
    enabled: isLoggedIn,
    queryFn: ({ pageParam, signal }) => getOrders({ page: pageParam, signal }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    select: mergePages,
    retry: (failureCount, error) => error.status !== 401 && failureCount < LIST_RETRY_COUNT,
    refetchInterval: (query) => (query.state.data ? getOrderListRefetchInterval(mergePages(query.state.data)) : false),
    // 화면을 떠나면 바로 버린다. 같은 탭에서 다른 사람이 로그인했을 때 이전 사람의 주문이 보이면 안 된다.
    gcTime: 0,
  })
}

/** 주문 만들기. POST라서 자동으로 다시 보내지 않는다 (AGENTS.md CRITICAL). 화면에서는 useOrderPurchase를 쓴다. */
export function useCreateOrderMutation() {
  return useMutation({
    mutationFn: createOrder,
    retry: 0,
  })
}

/**
 * 결제 전 확인 (주문 상태, 금액, 결제 마감 시각). 화면에 돌아오면 다시 불러온다: 그사이 결제되거나 만료됐을 수 있다.
 * @param orderNo 주문 번호 (ref나 getter)
 */
export function useOrderCheckoutQuery(orderNo) {
  const { session, isLoggedIn } = useAuth()
  return useQuery({
    queryKey: ['order', 'checkout', session, computed(() => toValue(orderNo))],
    queryFn: ({ queryKey, signal }) => getOrderCheckout(queryKey[3], { signal }),
    enabled: computed(() => isLoggedIn.value && Boolean(toValue(orderNo))),
    gcTime: 0,
    // 결제창에서 돌아왔을 때 이 조회에 연결된 결제 준비 POST가 저절로 나가지 않게 한다.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // 로그인이 필요하거나(401) 없는 주문(404)은 다시 불러도 같다.
    retry: (failureCount, error) => ![401, 404].includes(error.status) && failureCount < CHECKOUT_RETRY_COUNT,
  })
}
