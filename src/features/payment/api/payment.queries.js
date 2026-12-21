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
    // FAILED 뒤에는 서버가 새 결제 번호를 발급한다. 이전 구매자 정보도 함께 버린다.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

/**
 * 결제 확인 결과. 결제 결과 화면에 들어오면 한 번 부른다. paymentId가 없으면 부르지 않는다.
 * POST지만 여러 번 불러도 같은 결과라서 조회처럼 쓴다. 자동 재시도·포커스 때 다시 부르기는 하지 않고,
 * 사람이 "다시 확인"을 누를 때만 refetch한다 (AGENTS.md CRITICAL).
 */
export function usePaymentCompletionQuery(paymentId, code) {
  return useQuery({
    queryKey: ['payment', 'complete', paymentId, code],
    queryFn: () => completePayment(toValue(paymentId), toValue(code)),
    enabled: computed(() => Boolean(toValue(paymentId))),
    retry: false,
    // READY로 돌아온 결제는 같은 번호로 다시 시도할 수 있다.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}
