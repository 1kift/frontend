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

// GET /api/v1/events → { items, page, hasNext }
export const eventPageSchema = pageSchema(eventSchema)
