import { useQuery } from '@tanstack/vue-query'
import { toValue } from 'vue'
import { preparePayment } from './payment.api'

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
