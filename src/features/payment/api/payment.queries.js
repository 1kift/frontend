import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { completePayment, preparePayment } from './payment.api'

/**
 * 주문의 결제 준비 정보(상품명, 금액, PortOne 값). 체크아웃 화면에 들어오면 한 번 부른다.
 * POST지만 같은 주문이면 같은 결과라서 조회처럼 쓴다. 자동 재시도는 하지 않는다 (AGENTS.md CRITICAL).
 */
export function usePreparedPaymentQuery(orderNo) {
  return useQuery({
    queryKey: ['payment', 'prepared', orderNo],
    queryFn: () => preparePayment(toValue(orderNo)),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

/**
 * 결제 확인 결과. 결제 결과 화면에 들어오면 한 번 부른다. paymentId가 없으면 부르지 않는다.
 * POST지만 여러 번 불러도 같은 결과라서 조회처럼 쓴다. 자동 재시도·포커스 때 다시 부르기는 하지 않고,
 * 사람이 "다시 확인"을 누를 때만 refetch한다 (AGENTS.md CRITICAL).
 */
export function usePaymentCompletionQuery(paymentId) {
  return useQuery({
    queryKey: ['payment', 'complete', paymentId],
    queryFn: () => completePayment(toValue(paymentId)),
    enabled: computed(() => Boolean(toValue(paymentId))),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}
