// POST /api/v1/payments(결제 준비) 응답 → 결제 준비 정보 (docs/API.md)
import { z } from 'zod'
import { PAYMENT_STATUS } from '../model/payment.model'

export const preparedPaymentSchema = z
  .object({
    paymentId: z.string(),
    orderName: z.string(),
    totalAmount: z.number().int(),
    currency: z.literal('KRW'),
    payment: z.literal('CARD'),
    storeId: z.string(),
    channelKey: z.string(),
    // 구매자 정보 (API 협의 14). KG이니시스 채널은 이름·휴대폰·이메일이 모두 있어야 결제창을 연다.
    // PortOne customer로 넘기고, 화면에 보여 주거나 저장하지 않는다.
    buyer: z
      .object({ name: z.string().min(1), phone: z.string().min(1), email: z.string().min(1) })
      .nullish(),
  })
  .transform((r) => ({
    paymentId: r.paymentId,
    orderName: r.orderName,
    totalAmount: r.totalAmount, // 원 단위. 화면에서 다시 계산하지 않는다
    currency: r.currency,
    payMethod: r.payment,
    storeId: r.storeId,
    channelKey: r.channelKey,
    customer: r.buyer ? { fullName: r.buyer.name, phoneNumber: r.buyer.phone, email: r.buyer.email } : null,
  }))

// POST /api/v1/payments/complete(결제 확인) 응답 → 결제 확인 결과 (지금 백엔드 CompletePaymentResponse, docs/API.md 협의 6)
// 서버가 PortOne에 결제를 조회해 금액·통화·상점이 맞으면 PAID로 바꾼 뒤의 상태다.
// 상태는 아는 값만 받는다: 모르는 값이면 실패시켜 "확인하지 못했어요"로 보여 준다 (결제 완료를 추측하지 않는다).
export const paymentCompletionSchema = z
  .object({
    paymentId: z.string().min(1),
    orderNo: z.string().min(1),
    status: z.enum(Object.values(PAYMENT_STATUS)),
  })
  .transform((r) => ({ paymentId: r.paymentId, orderNo: r.orderNo, status: r.status }))
