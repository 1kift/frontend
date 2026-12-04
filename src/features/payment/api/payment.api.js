// 결제 API. PortOne SDK는 features/payment 안에서만 import한다 (docs/ARCHITECTURE.md 7절).
import * as PortOne from '@portone/browser-sdk/v2'
import { request } from '@/shared/api/http'
import { toPortOneRequest } from '../model/payment.model'
import { preparedPaymentSchema } from './payment.schema'

/** 결제 준비. 같은 주문으로 다시 불러도 같은 paymentId가 온다 (멱등). 만료된 주문이면 409. */
export function preparePayment(orderNo) {
  return request('/api/v1/payments', preparedPaymentSchema, { method: 'POST', body: { orderNo } })
}

/**
 * PortOne 결제창을 연다. 모바일에서는 redirectUrl로 이동하고 이 함수는 끝나지 않을 수 있다.
 * @returns {Promise<{ ok: true, paymentId: string } | { ok: false, code: string }>}
 */
export async function openPaymentWindow(prepared, { redirectUrl }) {
  const response = await PortOne.requestPayment(toPortOneRequest(prepared, { redirectUrl }))
  if (!response || response.code !== undefined) {
    return { ok: false, code: response?.code ?? 'PORTONE_NO_RESPONSE' }
  }
  return { ok: true, paymentId: response.paymentId }
}
