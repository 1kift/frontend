// 결제 관련 순수 함수
import { CLIENT_ERROR_CODE } from '@/shared/api/errors'

/**
 * 결제 준비 정보 → PortOne V2 requestPayment 인자. 서버가 준 값을 그대로 넘긴다 (AGENTS.md CRITICAL).
 * 구매자 정보는 KG이니시스 채널에서 필수다 (API 협의 14). 서버가 주지 않으면 넣지 않는다.
 * 값을 하나씩 옮겨 일반 객체로 만든다: PortOne은 이 객체를 결제창에 postMessage로 넘기는데,
 * vue-query의 data(Vue 반응형 Proxy)가 그대로 섞이면 복사하지 못해(DataCloneError) 결제창이 열리지 않는다.
 */
export function toPortOneRequest(prepared, { redirectUrl }) {
  const request = {
    storeId: prepared.storeId,
    channelKey: prepared.channelKey,
    paymentId: prepared.paymentId,
    orderName: prepared.orderName,
    totalAmount: prepared.totalAmount,
    currency: prepared.currency, // @portone/browser-sdk 0.2.x는 "KRW"를 그대로 받는다
    payMethod: prepared.payMethod,
    redirectUrl,
  }
  const { customer } = prepared
  if (customer) {
    request.customer = { fullName: customer.fullName, phoneNumber: customer.phoneNumber, email: customer.email }
  }
  return request
}

/** 결제 준비 실패 → 화면 문구 */
export function preparePaymentErrorMessage(error) {
  if (error?.status === 409) return '결제 시간이 지났거나 이미 결제한 주문이에요. 이벤트에서 다시 주문해 주세요.'
  if (error?.status === 404) return '주문을 찾을 수 없어요.'
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인해 주세요.'
  return '결제 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
}

/** PortOne 결제창 실패 → 화면 문구 (사용자가 창을 닫은 경우 포함) */
export function paymentWindowErrorMessage() {
  return '결제가 완료되지 않았어요. 다시 시도해 주세요.'
}

const PAY_METHOD_LABELS = Object.freeze({ CARD: '신용/체크카드' })

/** 서버가 준 결제 수단(payMethod) → 화면 문구. 모르는 값이면 null (화면에서 줄을 숨긴다) */
export function payMethodLabel(payMethod) {
  return PAY_METHOD_LABELS[payMethod] ?? null
}

// ── 결제 결과

/** 서버의 결제 상태 (POST /payments/complete 응답의 status) */
export const PAYMENT_STATUS = Object.freeze({
  PAID: 'PAID', // 결제 완료 (서버가 PortOne에 확인함)
  READY: 'READY', // 아직 결제되지 않음 (같은 paymentId로 다시 결제할 수 있다)
  FAILED: 'FAILED', // 결제 실패
  CANCELLED: 'CANCELLED', // 결제됐지만 서버가 환불함 (결제 시간이 지난 뒤 결제, 금액이 주문과 다름)
})

/** 결제 결과 화면 단계 */
export const PAYMENT_RESULT_PHASE = Object.freeze({
  CONFIRMING: 'confirming', // 서버에 확인하는 중
  PAID: 'paid', // 결제 완료
  RETRYABLE: 'retryable', // 아직 결제되지 않음 → 다시 결제하기 (결제 시간이 지났으면 결제 준비가 409로 알린다)
  REFUNDED: 'refunded', // 서버가 환불함 → 이벤트에서 다시 주문
  NOT_FOUND: 'notFound', // paymentId가 없거나 서버에 없는 결제
  UNKNOWN: 'unknown', // 확인 요청이 실패함 → 다시 확인
})

/**
 * 결제 결과 주소(/payments/result?paymentId=…)의 쿼리 → { paymentId }.
 * PortOne이 붙이는 code·message는 읽지 않는다: 주소는 누구나 바꿀 수 있고, 결과는 서버 확인으로만 정한다.
 */
export function parsePaymentResult(query) {
  const raw = Array.isArray(query?.paymentId) ? query.paymentId[0] : query?.paymentId
  return { paymentId: typeof raw === 'string' && raw !== '' ? raw : null }
}

/**
 * 결제 결과 화면 단계. 완료는 서버가 PAID라고 할 때만이다 (docs/PRD.md 문제 5).
 * 결제 시간이 지난 뒤에 결제가 끝나면 서버가 PortOne에서 환불하고 CANCELLED를 준다. 화면에서 따로 판단하지 않는다.
 * 백엔드는 결제 마감 시각을 주지 않으므로 여기서 만료를 판단하지 않는다. 다시 결제하면 결제 준비가 409로 알린다.
 */
export function getPaymentResultPhase({ paymentId, confirming, status, error }) {
  if (!paymentId) return PAYMENT_RESULT_PHASE.NOT_FOUND
  if (confirming) return PAYMENT_RESULT_PHASE.CONFIRMING
  if (error) return error.status === 404 ? PAYMENT_RESULT_PHASE.NOT_FOUND : PAYMENT_RESULT_PHASE.UNKNOWN
  if (status === PAYMENT_STATUS.PAID) return PAYMENT_RESULT_PHASE.PAID
  if (status === PAYMENT_STATUS.CANCELLED) return PAYMENT_RESULT_PHASE.REFUNDED
  if (status === PAYMENT_STATUS.READY || status === PAYMENT_STATUS.FAILED) return PAYMENT_RESULT_PHASE.RETRYABLE
  return PAYMENT_RESULT_PHASE.CONFIRMING
}

/** 결제 확인 실패 → 화면 문구. 결제가 이미 됐을 수 있으니 다시 결제하라고 하지 않는다. */
export function paymentCompletionErrorMessage(error) {
  if (error?.code === CLIENT_ERROR_CODE.NETWORK_ERROR) return '네트워크 연결을 확인한 뒤 다시 확인해 주세요.'
  if (error?.status === 401) return '로그인이 필요해요. 로그인한 뒤 다시 확인해 주세요.'
  return '잠시 후 다시 확인해 주세요. 결제가 됐다면 다시 결제하지 않아도 돼요.'
}
