import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { PAYMENT_RESULT_PHASE as P } from '../model/payment.model'
import { usePaymentResult } from './usePaymentResult'

// 백엔드에 결제 확인 API가 없어서 결과 화면은 서버에 묻지 않는다 (docs/API.md 협의 6).
// 테스트 환경은 처리하지 않은 요청을 오류로 만든다(vitest.setup.js): 아래 테스트가 통과하면 요청이 없다는 뜻이다.
describe('usePaymentResult (결제 결과 화면: PortOne 결제창 결과로만 정한다)', () => {
  it('주소의 쿼리로 단계를 정하고, 주소가 바뀌면 따라 바뀐다', () => {
    const query = ref({ paymentId: 'pay_1' })
    const { phase } = usePaymentResult(query)
    expect(phase.value).toBe(P.REQUESTED)
    query.value = { paymentId: 'pay_1', code: 'FAILURE_TYPE_PG', message: '실패' }
    expect(phase.value).toBe(P.FAILED)
    query.value = {}
    expect(phase.value).toBe(P.NOT_FOUND)
  })

  it('getter도 받는다 (페이지는 () => route.query를 넘긴다)', () => {
    const { phase } = usePaymentResult(() => ({ paymentId: 'pay_1' }))
    expect(phase.value).toBe(P.REQUESTED)
  })
})
