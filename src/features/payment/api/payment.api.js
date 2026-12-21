// 결제 API. PortOne SDK는 features/payment 안에서만 import한다 (docs/ARCHITECTURE.md 7절).
import * as PortOne from '@portone/browser-sdk/v2'
import { request } from '@/shared/api/http'
import { toPortOneRequest } from '../model/payment.model'
import { paymentCompletionSchema, preparedPaymentSchema } from './payment.schema'

/** 결제 준비. READY면 같은 번호를, FAILED 뒤에는 새 번호를 받는다. 만료된 주문이면 409. */
export function preparePayment(orderNo, { signal } = {}) {
  return request('/api/v1/payments', preparedPaymentSchema, { method: 'POST', body: { orderNo }, signal })
}

/**
 * 결제 확인. 서버가 PortOne에 결제를 조회해 상태·금액을 확인하고, 결제됐으면 주문을 완료로 바꾼다.
 * 여러 번 불러도 같은 결과다 (docs/API.md 협의 필요 6).
 * code: 결제창을 닫았을 때 PortOne이 준 오류 코드(FAILURE_TYPE_PG). 있을 때만 보낸다.
 */
export function completePayment(paymentId, { code, signal } = {}) {
  const body = code ? { paymentId, code } : { paymentId }
  return request('/api/v1/payments/complete', paymentCompletionSchema, { method: 'POST', body, signal })
}

/**
 * PortOne 결제창을 연다. 모바일에서는 redirectUrl로 이동하고 이 함수는 끝나지 않을 수 있다.
 * 결제창을 닫아 PG 오류가 온 경우에도 서버에서 실제 결제를 확인한다.
 * @returns {Promise<{ paymentId: string, code?: string } | null>}
 */
export async function openPaymentWindow(prepared, { redirectUrl }) {
  const response = await PortOne.requestPayment(toPortOneRequest(prepared, { redirectUrl }))
  if (!response?.paymentId || response.paymentId !== prepared.paymentId) return null
  if (response.code !== undefined && response.code !== 'FAILURE_TYPE_PG') return null
  return { paymentId: response.paymentId, code: response.code }
}
