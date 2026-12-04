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

// POST /api/v1/payments/complete(결제 확인) 응답 → 결제 확인 결과 (docs/API.md 협의 필요 6의 합의 모양)
// 상태는 아는 값만 받는다: 모르는 값이면 실패시켜 "확인하지 못했어요"로 보여 준다 (결제 완료를 추측하지 않는다).
export const paymentCompletionSchema = z
  .object({
    paymentId: z.string().min(1),
    orderNo: z.string().min(1),
    status: z.enum(Object.values(PAYMENT_STATUS)),
    // 결제 마감 시각. 오프셋이 붙은 ISO-8601만 믿고, 없거나 모양이 다르면 null (다시 결제하기의 만료 판단은 결제 준비가 한다)
    expiredAt: z.iso.datetime({ offset: true }).nullish().catch(null),
  })
  .transform((r) => ({
    paymentId: r.paymentId,
    orderNo: r.orderNo,
    status: r.status,
    expiresAt: r.expiredAt ? Date.parse(r.expiredAt) : null,
  }))
