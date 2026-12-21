// POST /api/v1/orders(주문 만들기) 응답 { orderNo, status, totalPrice, expiredAt } → 주문.
// status(항상 PENDING)와 totalPrice는 쓰는 화면이 없어서 내보내지 않는다. 결제 금액은 결제 준비 응답을 쓴다.
// 지금 백엔드의 expiredAt(결제 마감 시각)에는 오프셋이 없어서 아직 쓰지 못한다 (docs/API.md 협의 5·12).
import { z } from 'zod'
import { pageSchema } from '@/shared/api/envelope'
import { ORDER_STATUS } from '../model/order.model'

// expiredAt은 오프셋(+09:00, Z)이 붙은 ISO-8601만 믿는다. 없거나 모양이 다르면 null로 두고 화면이 대신 계산한다.
// 여기서 실패시키면 안 된다: 주문은 이미 만들어졌고 1분이 지나가는데, 오류로 보이면 결제하러 가지 못한다.
const expiredAtSchema = z.iso.datetime({ offset: true }).nullish().catch(null)

export const createdOrderSchema = z
  .object({
    orderNo: z.string().min(1),
    expiredAt: expiredAtSchema,
  })
  .transform((r) => ({
    orderNo: r.orderNo,
    expiresAt: r.expiredAt ? Date.parse(r.expiredAt) : null, // 결제 마감 시각 (epoch ms), 모르면 null
  }))

// 이미 주문한 이벤트에 또 주문했을 때(409 ALREADY_ORDERED) 실패 응답에 함께 오는 기존 주문.
// expiredAt은 내보내지 않는다: serverTime이 없어서 남은 시간을 믿을 수 있게 계산할 수 없다 (결제 전 확인으로 알아낸다).
export const existingOrderSchema = z
  .object({
    orderNo: z.string().min(1),
    displayStatus: z.enum(Object.values(ORDER_STATUS)),
    payable: z.boolean(),
  })
  .transform((r) => ({ orderNo: r.orderNo, status: r.displayStatus, payable: r.payable }))

// 백엔드 LocalDateTime → epoch ms. 오프셋이 없으면 한국 시간으로 읽는다 (docs/ARCHITECTURE.md 3-1, API 협의 5).
const localDateTimeSchema = z.iso
  .datetime({ local: true, offset: true })
  .transform((value) => Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}+09:00`))

// GET /api/v1/orders(내 주문 목록) 응답 → { items, page, hasNext }.
// expiredAt은 내보내지 않는다: 이 응답에는 serverTime이 없어서 남은 시간을 믿을 수 있게 계산할 수 없다.
export const orderPageSchema = pageSchema(
  z
    .object({
      orderNo: z.string().min(1),
      productName: z.string().nullable(),
      quantity: z.number().int(),
      totalPrice: z.number().int(),
      displayStatus: z.enum(Object.values(ORDER_STATUS)),
      payable: z.boolean(),
      orderedAt: localDateTimeSchema,
    })
    .transform((r) => ({
      orderNo: r.orderNo,
      productName: r.productName, // 상품을 찾지 못하면 null
      quantity: r.quantity,
      totalAmount: r.totalPrice, // 원 단위
      status: r.displayStatus,
      payable: r.payable,
      orderedAt: r.orderedAt,
    })),
)

// GET /api/v1/orders/{orderNo}/checkout(결제 전 확인) 응답 → 결제 전 확인.
// 주문 만들기와 달리 조회라서 모양이 다르면 실패시킨다: 상태를 추측하지 않고, 다시 불러도 안전하다.
// orderedAt, unitPrice, quantity, buyer(개인정보)는 쓰는 화면이 없어서 내보내지 않는다.
export const orderCheckoutSchema = z
  .object({
    orderNo: z.string().min(1),
    productName: z.string().nullable(),
    totalPrice: z.number().int(),
    displayStatus: z.enum(Object.values(ORDER_STATUS)),
    payable: z.boolean(),
    expiredAt: localDateTimeSchema,
    serverTime: localDateTimeSchema,
    pendingPaymentId: z.string().min(1).nullable(),
  })
  .transform((r) => ({
    orderNo: r.orderNo,
    productName: r.productName, // 상품을 찾지 못하면 null
    totalAmount: r.totalPrice, // 원 단위. 화면에서 다시 계산하지 않는다
    status: r.displayStatus,
    payable: r.payable,
    expiresAt: r.expiredAt,
    serverTime: r.serverTime, // 응답 시점의 서버 시각. order.api.js가 expiresAt을 맞추는 데만 쓴다
    pendingPaymentId: r.pendingPaymentId,
  }))
