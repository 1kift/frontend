import { computed, toValue } from 'vue'
import { usePaymentCompletionQuery } from '../api/payment.queries'
import {
  getPaymentResultPhase,
  parsePaymentResult,
  PAYMENT_RESULT_PHASE,
  paymentCompletionErrorMessage,
} from '../model/payment.model'

/**
 * 결제 결과 화면: 주소의 paymentId로 서버에 결제를 확인하고(POST /payments/complete) 화면 단계를 정한다.
 * @param query 결제 결과 주소의 쿼리 (ref나 getter, 예: () => route.query)
 * @param windowResult 체크아웃에서 받은 결제창 응답. 모바일 리디렉션에는 없다.
 * @returns {{ phase, errorMessage, orderNo, retry }}
 *   orderNo: 확인된 결제의 주문 번호 또는 null. 페이지가 "다시 결제하기"(같은 주문의 체크아웃) 링크를 만들 때 쓴다.
 */
export function usePaymentResult(query, windowResult) {
  const paymentId = computed(() => parsePaymentResult(toValue(query)).paymentId)
  const code = computed(() => (windowResult?.paymentId === paymentId.value ? windowResult.code : undefined))
  const completion = usePaymentCompletionQuery(paymentId, code)

  const phase = computed(() =>
    getPaymentResultPhase({
      paymentId: paymentId.value,
      confirming: completion.isFetching.value,
      status: completion.data.value?.status ?? null,
      error: completion.error.value,
    }),
  )
  const errorMessage = computed(() =>
    phase.value === PAYMENT_RESULT_PHASE.UNKNOWN ? paymentCompletionErrorMessage(completion.error.value) : null,
  )
  const orderNo = computed(() => completion.data.value?.orderNo ?? null)

  /** 사람이 "다시 확인"을 눌렀을 때만 다시 묻는다. 확인 중이면 무시한다. */
  function retry() {
    if (!paymentId.value || completion.isFetching.value) return
    completion.refetch()
  }

  return { phase, errorMessage, orderNo, retry }
}
