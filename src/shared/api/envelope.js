// 백엔드 공통 응답 형식 (docs/API.md "공통 응답 형식"). null인 필드는 JSON에서 빠진다.
import { z } from 'zod'

const fieldErrorSchema = z.object({ field: z.string(), reason: z.string() })

export const envelopeSchema = z.object({
  success: z.boolean(),
  data: z.unknown().optional(),
  message: z.string().optional(),
  error: z
    .object({
      code: z.string(),
      message: z.string(),
      errors: z.array(fieldErrorSchema).optional(),
    })
    .optional(),
})

/** 백엔드 PageResponse → { items, page, hasNext } */
export function pageSchema(itemSchema) {
  return z
    .object({
      content: z.array(itemSchema),
      page: z.number().int(),
      hasNext: z.boolean(),
    })
    .transform((p) => ({ items: p.content, page: p.page, hasNext: p.hasNext }))
}
