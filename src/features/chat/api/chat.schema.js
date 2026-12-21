import { z } from 'zod'
import { pageSchema } from '@/shared/api/envelope'
import { CHAT_EVENT } from '../model/chat.model'

// /topic/chat과 최근 내역의 메시지. createdAt과 role은 쓰는 화면이 없어서 내보내지 않는다.
const messageSchema = z
  .object({ chatId: z.string().min(1), nickname: z.string(), content: z.string() })
  .transform(({ chatId, nickname, content }) => ({ id: chatId, nickname, content }))

// GET /api/v1/chats. 오래된 순으로 최대 30개
export const historySchema = z.array(messageSchema)

// /topic/chat → 채팅 목록에 반영할 일 (model의 applyChatEvent)
export const messageEventSchema = messageSchema.transform((message) => ({ type: CHAT_EVENT.MESSAGE, message }))

// /topic/chat/events
const VISIBILITY = { CHAT_HIDDEN: CHAT_EVENT.HIDDEN, CHAT_MASKED: CHAT_EVENT.MASKED }
export const visibilityEventSchema = z
  .object({ eventType: z.enum(Object.keys(VISIBILITY)), chatId: z.string().min(1) })
  .transform(({ eventType, chatId }) => ({ type: VISIBILITY[eventType], id: chatId }))

// /user/queue/errors. REST envelope와 모양이 다르다. 제재가 아니면 sanctionType이 없다.
export const sendErrorSchema = z
  .object({ code: z.string(), message: z.string(), sanctionType: z.enum(['WARNING', 'BAN']).nullish() })
  .transform(({ code, message, sanctionType }) => ({ code, message, sanctionType: sanctionType ?? null }))

const sanctionSchema = z.object({
  id: z.int().positive().transform(String),
  chatId: z.string().min(1),
  nickname: z.string(),
  sanctionType: z.enum(['WARNING', 'BAN']),
  reason: z.enum(['SPAM', 'ABUSE', 'ADVERTISEMENT', 'PRIVACY', 'OTHER']),
}).transform(({ sanctionType, ...user }) => ({ ...user, type: sanctionType }))

export const sanctionsSchema = pageSchema(sanctionSchema)

export function evidenceSchema(chatId) {
  return z.object({ chatId: z.literal(chatId), content: z.string().min(1) })
    .transform(({ content }) => content)
}
