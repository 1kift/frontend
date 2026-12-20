import { z } from 'zod'
import { pageSchema } from '@/shared/api/envelope'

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
