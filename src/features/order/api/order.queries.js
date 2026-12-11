import { useMutation } from '@tanstack/vue-query'
import { createOrder } from './order.api'

/** 주문 만들기. POST라서 자동으로 다시 보내지 않는다 (AGENTS.md CRITICAL). 화면에서는 useOrderPurchase를 쓴다. */
export function useCreateOrderMutation() {
  return useMutation({
    mutationFn: createOrder,
    retry: 0,
  })
}
