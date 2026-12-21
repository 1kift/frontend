// payment: PortOne 결제 요청, 결제 결과 확인
// 바깥에 공개할 것만 여기서 export한다 (docs/ARCHITECTURE.md 3-4).
// useCheckoutPayment(orderNo) → { now, expiresAt, prepared, paying, stoppedMessage, errorMessage, canRetry, retry, pay }
//   pay(redirectUrl) → Promise<string | null>. 결과 화면에서 서버에 확인할 paymentId만 돌려준다.
export { useCheckoutPayment } from './composables/useCheckoutPayment'
export { usePreparedPaymentQuery } from './api/payment.queries'
export { usePaymentWindow } from './composables/usePaymentWindow'
export { preparePaymentErrorMessage } from './model/payment.model'
export { default as PaymentPayButton } from './components/PaymentPayButton.vue'
export { default as PaymentSummary } from './components/PaymentSummary.vue'

// ── 결제 결과 (pages/PaymentResultPage.vue)
// usePaymentResult(query) → { phase, errorMessage, orderNo, retry }
//   query: 결제 결과 주소의 쿼리 (ref나 getter). paymentId만 읽고 PortOne이 붙인 code·message는 쓰지 않는다.
//   phase: PAYMENT_RESULT_PHASE 값. 완료(paid)는 서버(POST /payments/complete)가 PAID라고 할 때만이다.
//   orderNo: string | null  확인된 결제의 주문 번호. "다시 결제하기" 링크에 쓴다.
//   retry(): "다시 확인". 자동으로는 다시 묻지 않는다.
// PaymentResult: props phase, orderNo, errorMessage / emits ['retry'] / 슬롯 actions (페이지의 링크)
export { PAYMENT_RESULT_PHASE } from './model/payment.model'
export { usePaymentResult } from './composables/usePaymentResult'
export { default as PaymentResult } from './components/PaymentResult.vue'
