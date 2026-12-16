import { useMutation, useQuery } from '@tanstack/vue-query'
import { toValue } from 'vue'
import { createOrder, getOrderCheckout } from './order.api'

const CHECKOUT_RETRY_COUNT = 2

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
  return useQuery({
    queryKey: ['order', 'checkout', orderNo],
    queryFn: ({ signal }) => getOrderCheckout(toValue(orderNo), { signal }),
    // 로그인이 필요하거나(401) 없는 주문(404)은 다시 불러도 같다.
    retry: (failureCount, error) => ![401, 404].includes(error.status) && failureCount < CHECKOUT_RETRY_COUNT,
  })
}
