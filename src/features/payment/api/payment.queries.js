import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { useAuth } from '@/features/auth'
import { completePayment, preparePayment } from './payment.api'

// 두 요청 모두 POST다. 화면에 다시 들어오면 새로 확인하고, 포커스·재연결·실패로 다시 보내지는 않는다.
// 세션이 바뀌거나 화면을 떠나면 이전 요청을 취소하고 구매자 정보와 결제 결과를 버린다.
// FAILED 뒤에는 서버가 새 결제 번호를 발급하므로 이전 준비 정보를 다시 쓰지 않는다.
function usePaymentQuery(kind, id, requestPayment, code = null) {
  const { session, isLoggedIn } = useAuth()
  const target = computed(() => toValue(id))
  // 결제창 오류 코드도 키에 넣어, 코드 없이 확인한 결과와 섞이지 않게 한다.
  const sentCode = computed(() => toValue(code) ?? null)
  return useQuery({
    queryKey: ['payment', kind, session, target, sentCode],
    queryFn: ({ queryKey, signal }) => requestPayment(queryKey[3], { code: queryKey[4] ?? undefined, signal }),
    enabled: computed(() => isLoggedIn.value && Boolean(target.value)),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

/** 주문을 확인하기 전에는 orderNo를 null로 둔다. */
export function usePreparedPaymentQuery(orderNo) {
  return usePaymentQuery('prepared', orderNo, preparePayment)
}

/** code: 결제창을 닫았을 때 받은 오류 코드. 같은 결제 번호일 때만 넘긴다 (usePaymentResult). */
export function usePaymentCompletionQuery(paymentId, code) {
  return usePaymentQuery('complete', paymentId, completePayment, code)
}
