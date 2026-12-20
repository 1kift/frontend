import { request } from '@/shared/api/http'
import { evidenceSchema, sanctionsSchema } from './chat.schema'

const sanctionsPath = '/api/v1/admin/chats/sanctions'

export function getChatSanctions(page, signal) {
  return request(`${sanctionsPath}?activeOnly=true&page=${page}`, sanctionsSchema, { signal })
}

export function getSanctionEvidence({ id, chatId }, signal) {
  return request(`${sanctionsPath}/${id}/evidence`, evidenceSchema(chatId), { signal })
}
