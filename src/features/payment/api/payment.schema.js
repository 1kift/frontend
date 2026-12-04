// POST /api/v1/payments(결제 준비) 응답 → 결제 준비 정보 (docs/API.md)
import { z } from 'zod'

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
