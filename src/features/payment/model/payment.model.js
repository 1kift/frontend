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
// 백엔드에 결제 확인 API가 없어서(docs/API.md 협의 6) 결과는 PortOne 결제창이 돌려준 것으로만 정한다.
// 서버가 확인하기 전이므로 "결제 완료"라고 하지 않는다 (docs/PRD.md 문제 5). 확인 API가 생기면 서버 확인으로 바꾼다.

/** 결제 결과 화면 단계 */
export const PAYMENT_RESULT_PHASE = Object.freeze({
  REQUESTED: 'requested', // 결제창이 실패 없이 끝남. 서버 확인 전이라 "요청이 끝났어요"까지만 말한다
  FAILED: 'failed', // PortOne이 실패를 알림 (창을 닫은 경우 포함)
  NOT_FOUND: 'notFound', // paymentId가 없음
})

const firstValue = (value) => (Array.isArray(value) ? value[0] : value)
const isFilled = (value) => typeof value === 'string' && value !== ''

/**
 * 결제 결과 주소(/payments/result?paymentId=…&code=…)의 쿼리 → { paymentId, failed }.
 * PortOne은 실패하면 code·message를 붙인다. code가 있는지만 보고 message는 쓰지 않는다:
 * 주소는 누구나 바꿀 수 있어서 화면 문구는 단계마다 코드로 정한다.
 */
export function parsePaymentResult(query) {
  const paymentId = firstValue(query?.paymentId)
  return { paymentId: isFilled(paymentId) ? paymentId : null, failed: isFilled(firstValue(query?.code)) }
}

/** 결제 결과 화면 단계. paymentId가 없으면 찾을 수 없음, PortOne이 실패를 알렸으면 실패, 아니면 요청이 끝남. */
export function getPaymentResultPhase({ paymentId, failed }) {
  if (!paymentId) return PAYMENT_RESULT_PHASE.NOT_FOUND
  if (failed) return PAYMENT_RESULT_PHASE.FAILED
  return PAYMENT_RESULT_PHASE.REQUESTED
}
