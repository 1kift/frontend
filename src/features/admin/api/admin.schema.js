// 관리자 API 응답 → 도메인 타입 (docs/API.md "상품·이벤트 관리", "이벤트", "채팅 관리자 API")
import { z } from 'zod'
import { pageSchema } from '@/shared/api/envelope'

// 백엔드 LocalDateTime → epoch ms. 오프셋이 없으면 한국 시간으로 읽는다 (docs/ARCHITECTURE.md 3-1, API 협의 5).
const localDateTimeSchema = z.iso
  .datetime({ local: true, offset: true })
  .transform((value) => Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}+09:00`))

const roleSchema = z.enum(['USER', 'ADMIN'])

// GET /api/v1/products/{code}. 등록·수정 시각은 쓰는 화면이 없어서 내보내지 않는다.
export const adminProductSchema = z
  .object({
    code: z.string().min(1),
    name: z.string(),
    price: z.number().int(),
    stock: z.number().int(),
    deleted: z.boolean(),
  })
  .transform((r) => ({ code: r.code, name: r.name, price: r.price, stock: r.stock, deleted: r.deleted }))

// GET /api/v1/products
export const adminProductPageSchema = pageSchema(adminProductSchema)

// GET /api/v1/events/{eventId}. status는 언제나 OPEN이라 내보내지 않는다. 단계는 event의 getEventPhase로 계산한다 (ADR-014).
export const adminEventSchema = z
  .object({
    eventId: z.string().min(1),
    productCode: z.string().min(1),
    productName: z.string(),
    price: z.number().int(),
    totalStock: z.number().int(),
    remainingStock: z.number().int(),
    openAt: localDateTimeSchema,
    closeAt: localDateTimeSchema,
  })
  .transform((r) => ({
    eventId: r.eventId,
    productCode: r.productCode,
    productName: r.productName,
    price: r.price,
    totalStock: r.totalStock,
    remainingStock: r.remainingStock,
    openAt: r.openAt,
    closeAt: r.closeAt,
  }))

// GET /api/v1/users. 회원을 구분하는 값은 email이다 (서버가 ID를 주지 않는다).
export const adminMemberPageSchema = pageSchema(
  z
    .object({
      email: z.string().min(1),
      name: z.string(),
      nickname: z.string(),
      phone: z.string(),
      role: roleSchema,
      deleted: z.boolean(),
      createdAt: localDateTimeSchema,
      deletedAt: localDateTimeSchema.nullable(),
    })
    .transform((r) => ({
      email: r.email,
      name: r.name,
      nickname: r.nickname,
      phone: r.phone,
      role: r.role,
      withdrawn: r.deleted,
      joinedAt: r.createdAt,
      withdrawnAt: r.deletedAt,
    })),
)

// GET /api/v1/chats (server-chat). 페이지 없이 오래된 순으로 최대 30개가 온다. 서버가 가린 채팅은 content가 "*****"다.
export const adminChatsSchema = z.array(
  z
    .object({
      chatId: z.string().min(1),
      nickname: z.string(),
      content: z.string(),
      role: roleSchema,
      createdAt: localDateTimeSchema,
    })
    .transform((r) => ({
      chatId: r.chatId,
      nickname: r.nickname,
      content: r.content,
      role: r.role,
      sentAt: r.createdAt,
    })),
)

// 등록·수정·삭제·숨김·해제의 응답. 화면은 목록을 다시 불러오므로 값을 쓰지 않는다.
// 모양이 달라도 실패시키지 않는다: 이미 반영됐으므로, 오류로 보이면 다시 눌러 이벤트가 두 번 생긴다.
export const changeResultSchema = z.unknown().transform(() => null)

// 경고·정지의 응답. 같은 채팅을 같은 종류로 다시 제재하면 새로 만들지 않고 예전 제재를 돌려준다.
// 그 제재가 이미 풀렸거나 끝났으면 active가 false다: 성공으로 왔지만 지금 걸려 있는 제재는 없다.
// type은 실제로 걸린 제재다: 같은 날 세 번째 경고는 서버가 정지로 바꾼다. 알 수 없으면 null
export const sanctionResultSchema = z
  .object({ active: z.boolean(), sanctionType: z.enum(['WARNING', 'BAN']).nullable().catch(null) })
  .transform((r) => ({ active: r.active, type: r.sanctionType }))
  .catch({ active: true, type: null })
