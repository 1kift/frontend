// POST /api/v1/orders(주문 만들기) 응답 → 주문. 지금 백엔드는 { orderNo }만 준다.
// expiredAt(결제 마감 시각)은 백엔드에 요청한 값이다 (docs/API.md 협의 12). 오면 쓰고, 없으면 화면이 계산한다.
import { z } from 'zod'

// expiredAt은 오프셋(+09:00, Z)이 붙은 ISO-8601만 믿는다. 없거나 모양이 다르면 null로 두고 화면이 대신 계산한다.
// 여기서 실패시키면 안 된다: 주문은 이미 만들어졌으므로, 오류로 보이면 사용자가 다시 눌러 주문이 두 번 생긴다.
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
