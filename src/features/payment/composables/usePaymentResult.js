import { computed, toValue } from 'vue'
import { getPaymentResultPhase, parsePaymentResult } from '../model/payment.model'

/**
 * 결제 결과 화면: 주소의 쿼리(PortOne 결제창 결과)로 화면 단계를 정한다.
 * 백엔드에 결제 확인 API가 없어서 서버에 묻지 않는다 (docs/API.md 협의 6). 확인 API가 생기면 여기서 부른다.
 * @param query 결제 결과 주소의 쿼리 (ref나 getter, 예: () => route.query)
 * @returns {{ phase }} phase: PAYMENT_RESULT_PHASE 값
 */
export function usePaymentResult(query) {
  const phase = computed(() => getPaymentResultPhase(parsePaymentResult(toValue(query))))
  return { phase }
}
