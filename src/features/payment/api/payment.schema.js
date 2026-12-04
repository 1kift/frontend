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
  })
  .transform((r) => ({
    paymentId: r.paymentId,
    orderName: r.orderName,
    totalAmount: r.totalAmount, // 원 단위. 화면에서 다시 계산하지 않는다
    currency: r.currency,
    payMethod: r.payment,
    storeId: r.storeId,
    channelKey: r.channelKey,
  }))
