// payment: PortOne 결제 요청, 결제 결과 확인
// 바깥에 공개할 것만 여기서 export한다 (docs/ARCHITECTURE.md 3-4).
export { usePreparedPaymentQuery } from './api/payment.queries'
export { usePaymentWindow } from './composables/usePaymentWindow'
export { preparePaymentErrorMessage } from './model/payment.model'
export { default as PaymentPayButton } from './components/PaymentPayButton.vue'
export { default as PaymentSummary } from './components/PaymentSummary.vue'

// ── 결제 결과 (pages/PaymentResultPage.vue)
// usePaymentResult(query) → { phase }
//   query: 결제 결과 주소의 쿼리 (ref나 getter). paymentId와 PortOne 실패 code가 있는지만 읽고, message는 쓰지 않는다.
//   phase: PAYMENT_RESULT_PHASE 값 requested / failed / notFound. 백엔드에 결제 확인 API가 없어서 서버에 묻지 않고,
//          "결제 완료"라고 하지 않는다 (docs/API.md 협의 6, docs/PRD.md 문제 5).
// PaymentResult: props phase / 슬롯 actions (페이지의 링크)
export { PAYMENT_RESULT_PHASE } from './model/payment.model'
export { usePaymentResult } from './composables/usePaymentResult'
export { default as PaymentResult } from './components/PaymentResult.vue'
