// 공개 이벤트 응답 { eventId, price, openAt, closeAt, status } → 이벤트 (docs/API.md "이벤트").
// status는 언제나 OPEN이라 내보내지 않는다. 단계는 model의 getEventPhase로 계산한다 (ADR-014).
import { z } from 'zod'
import { pageSchema } from '@/shared/api/envelope'

// 백엔드 LocalDateTime → epoch ms. 오프셋이 없으면 한국 시간으로 읽는다 (docs/ARCHITECTURE.md 3-1, API 협의 5).
const localDateTimeSchema = z.iso
  .datetime({ local: true, offset: true })
  .transform((value) => Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}+09:00`))

const eventSchema = z
  .object({
    eventId: z.string().min(1),
    price: z.number().int(),
    openAt: localDateTimeSchema,
    closeAt: localDateTimeSchema,
  })
  .transform((r) => ({ eventId: r.eventId, price: r.price, openAt: r.openAt, closeAt: r.closeAt }))

// GET /api/v1/events/upcoming. 진행 중이거나 열릴 이벤트가 없으면 data 없이 온다 → null
export const upcomingEventSchema = eventSchema.nullish().transform((event) => event ?? null)

// GET /api/v1/events/{eventId}/result (로그인한 회원) → 이벤트 결과. 오픈·마감 시각은 응답에 없다.
// winners는 결제까지 끝낸 회원이고 주문한 순서다. 아무도 없으면 빈 배열이다.
export const eventResultSchema = z
  .object({
    eventId: z.string().min(1),
    productName: z.string(),
    price: z.number().int(),
    totalStock: z.number().int(),
    remainingStock: z.number().int(),
    winners: z.array(z.object({ nickname: z.string(), mine: z.boolean() })),
  })
  .transform((r) => ({
    eventId: r.eventId,
    productName: r.productName,
    price: r.price,
    totalStock: r.totalStock,
    remainingStock: r.remainingStock,
    winners: r.winners.map((winner) => ({ nickname: winner.nickname, mine: winner.mine })),
  }))

// GET /api/v1/events → { items, page, hasNext }
export const eventPageSchema = pageSchema(eventSchema)
