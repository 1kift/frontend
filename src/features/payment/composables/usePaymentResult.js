import { computed, toValue } from 'vue'
import { useServerNow } from '@/shared/lib/server-time'
import { usePaymentCompletionQuery } from '../api/payment.queries'
import {
  getPaymentResultPhase,
  parsePaymentResult,
  PAYMENT_RESULT_PHASE,
  paymentCompletionErrorMessage,
} from '../model/payment.model'

/**
 * 결제 결과 화면: 주소의 paymentId로 서버에 결제를 확인하고 화면 단계를 정한다.
 * @param query 결제 결과 주소의 쿼리 (ref나 getter, 예: () => route.query)
 * @returns {{ phase, errorMessage, order, retry }}
 *   order: 확인된 주문 { orderNo, expiresAt } 또는 null. 페이지가 "다시 결제하기" 링크를 만들 때 쓴다.
 */
export function usePaymentResult(query) {
  const paymentId = computed(() => parsePaymentResult(toValue(query)).paymentId)
  const completion = usePaymentCompletionQuery(paymentId)
  const now = useServerNow()

  const phase = computed(() =>
    getPaymentResultPhase({
      paymentId: paymentId.value,
      confirming: completion.isFetching.value,
      status: completion.data.value?.status ?? null,
      error: completion.error.value,
      expiresAt: completion.data.value?.expiresAt ?? null,
      now: now.value,
    }),
  )
  const errorMessage = computed(() =>
    phase.value === PAYMENT_RESULT_PHASE.UNKNOWN ? paymentCompletionErrorMessage(completion.error.value) : null,
  )
  const order = computed(() => {
    const data = completion.data.value
    return data ? { orderNo: data.orderNo, expiresAt: data.expiresAt } : null
  })

  /** 사람이 "다시 확인"을 눌렀을 때만 다시 묻는다. 확인 중이면 무시한다. */
  function retry() {
    if (!paymentId.value || completion.isFetching.value) return
    completion.refetch()
  }

  return { phase, errorMessage, order, retry }
}
