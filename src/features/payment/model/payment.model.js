// 결제 관련 순수 함수
import { CLIENT_ERROR_CODE } from '@/shared/api/errors'

/** 결제 준비 정보 → PortOne V2 requestPayment 인자. 서버가 준 값을 그대로 넘긴다 (AGENTS.md CRITICAL). */
export function toPortOneRequest(prepared, { redirectUrl }) {
  return {
    storeId: prepared.storeId,
    channelKey: prepared.channelKey,
    paymentId: prepared.paymentId,
    orderName: prepared.orderName,
    totalAmount: prepared.totalAmount,
    currency: prepared.currency, // @portone/browser-sdk 0.2.x는 "KRW"를 그대로 받는다
    payMethod: prepared.payMethod,
    redirectUrl,
  }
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
