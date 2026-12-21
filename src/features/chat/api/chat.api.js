import { Client } from '@stomp/stompjs'
import { ApiError } from '@/shared/api/errors'
import { request } from '@/shared/api/http'
import { getEnv } from '@/shared/config/env'
import {
  evidenceSchema,
  historySchema,
  messageEventSchema,
  sanctionsSchema,
  sendErrorSchema,
  visibilityEventSchema,
} from './chat.schema'

const sanctionsPath = '/api/v1/admin/chats/sanctions'
const CONNECTION_TIMEOUT_MS = 10_000

export function getChatSanctions(page, signal) {
  return request(`${sanctionsPath}?activeOnly=true&page=${page}`, sanctionsSchema, { signal })
}

export function getSanctionEvidence({ id, chatId }, signal) {
  return request(`${sanctionsPath}/${id}/evidence`, evidenceSchema(chatId), { signal })
}

/** 최근 채팅. 로그인 없이 볼 수 있다. */
export function getRecentChats(signal) {
  return request('/api/v1/chats', historySchema, { signal })
}

/** '/ws/chat'처럼 주소 없이 적으면 지금 화면과 같은 주소로 연결한다. */
function socketUrl() {
  const url = new URL(getEnv().chatWsUrl, globalThis.location?.href)
  url.protocol = url.protocol.replace('http', 'ws')
  return url.href
}

/** 약속과 다른 메시지 하나 때문에 채팅이 멈추지 않게 그 메시지만 버린다. */
function receive(schema, handle) {
  return ({ body }) => {
    let json
    try {
      json = JSON.parse(body)
    } catch {
      return
    }
    const result = schema.safeParse(json)
    if (result.success) handle(result.data)
  }
}

/**
 * 채팅 서버에 한 번 연결한다. 다시 연결하는 것은 부르는 쪽이 정한다: stompjs의 자동 재연결은 간격을 흩지 않아서,
 * 서버가 다시 켜질 때 모두가 같은 순간에 몰린다 (shared/lib/retry.js).
 * @param {{
 *   token: string | null,        없으면 읽기 전용으로 연결한다
 *   onOpen: () => void,          구독까지 마쳤을 때
 *   onEvent: (event: object) => void,  새 메시지, 숨김, 가림 (model의 applyChatEvent)
 *   onError: (error: ApiError) => void,  보낸 메시지의 실패. 제재면 sanctionType이 있다. 연결은 유지된다
 *   onClose: () => void,         끊겼거나, 시간 안에 연결하지 못했을 때. 이유는 알 수 없다 (docs/API.md 협의 16)
 * }} options
 * @returns {{ send: (content: string) => boolean, close: () => void }} close로 끊으면 onClose를 부르지 않는다
 */
export function connectChat({ token, onOpen, onEvent, onError, onClose }) {
  let closed = false

  const client = new Client({
    brokerURL: socketUrl(),
    connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    connectionTimeout: CONNECTION_TIMEOUT_MS,
    reconnectDelay: 0,
    onConnect() {
      client.subscribe('/topic/chat', receive(messageEventSchema, onEvent))
      client.subscribe('/topic/chat/events', receive(visibilityEventSchema, onEvent))
      client.subscribe(
        '/user/queue/errors',
        receive(sendErrorSchema, ({ code, message, sanctionType }) => {
          // HTTP 응답이 아니라서 status가 없다.
          onError(Object.assign(new ApiError({ code, status: 0, message }), { sanctionType }))
        }),
      )
      onOpen()
    },
    onWebSocketClose() {
      if (!closed) onClose()
    },
  })
  client.activate()

  return {
    send(content) {
      if (!client.connected) return false
      client.publish({
        destination: '/app/chat/send',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      return true
    },
    close() {
      closed = true
      client.deactivate()
    },
  }
}
