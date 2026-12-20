// chat 파트의 가짜 채팅 서버 (STOMP, docs/API.md "채팅"). 최근 내역과 제재 API의 가짜 응답은 admin.js에 있다.
// 보낸 메시지는 열려 있는 채팅에만 보이고 최근 내역에는 남지 않는다.
import { ws } from 'msw'

const TOKEN = /^Bearer mock-token-(.+)$/ // 로그인 가짜 응답(auth.js)이 주는 토큰
const sessions = new Set()
let messageCount = 0

/** STOMP 프레임: 명령, 헤더, 빈 줄, 본문, NULL 글자 */
function frame(command, headers, body = '') {
  const lines = Object.entries(headers).map(([name, value]) => `${name}:${value}`)
  return `${[command, ...lines].join('\n')}\n\n${body}\0`
}

function parse(data) {
  const text = data.replace(/^\n+/, '').replace(/\0\s*$/, '')
  const end = text.indexOf('\n\n')
  const [command, ...lines] = text.slice(0, end).split('\n')
  const headers = Object.fromEntries(
    lines.map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)]),
  )
  return { command, headers, body: text.slice(end + 2) }
}

function deliver(session, destination, payload) {
  const subscription = session.subscriptions.get(destination)
  if (!subscription) return
  const headers = { destination, subscription, 'message-id': `${(messageCount += 1)}` }
  session.client.send(frame('MESSAGE', headers, JSON.stringify(payload)))
}

/** 구독한 모두에게 보낸다. 다른 사람의 채팅이나 숨김·가림을 흉내 낼 때 테스트에서도 쓴다. */
export function broadcastChat(destination, payload) {
  for (const session of sessions) deliver(session, destination, payload)
}

/** 연결된 채팅을 모두 끊는다 (서버 재시작 흉내). */
export function disconnectChats() {
  for (const session of sessions) session.client.close()
}

/** 지금 연결된 사람. 로그인하지 않았으면 null */
export function connectedChatUsers() {
  return [...sessions].map(({ user }) => user)
}

const COMMANDS = {
  CONNECT(session, { headers }) {
    const { Authorization: authorization } = headers
    session.user = authorization ? (TOKEN.exec(authorization)?.[1] ?? null) : null
    // 실제 서버도 토큰이 잘못됐거나 만료됐으면 ERROR를 보내지도 끊지도 않고 가만히 있는다 (docs/API.md 협의 16).
    if (authorization && !session.user) return
    sessions.add(session)
    session.client.send(frame('CONNECTED', { version: '1.2', 'heart-beat': '0,0' }))
  },
  SUBSCRIBE(session, { headers }) {
    session.subscriptions.set(headers.destination, headers.id)
  },
  SEND(session, { body }) {
    if (!session.user) {
      deliver(session, '/user/queue/errors', { code: 'UNAUTHORIZED', message: '로그인이 필요합니다.' })
      return
    }
    broadcastChat('/topic/chat', {
      chatId: `mock-chat-${(messageCount += 1)}`,
      nickname: decodeURIComponent(session.user).split('@')[0],
      content: JSON.parse(body).content,
      createdAt: '2026-12-04T12:00:00',
      role: 'USER',
    })
  },
  DISCONNECT(session, { headers }) {
    session.client.send(frame('RECEIPT', { 'receipt-id': headers.receipt }))
  },
}

export const chatSocket = ws.link('*/ws/chat')

export const chatHandlers = [
  chatSocket.addEventListener('connection', ({ client }) => {
    const session = { client, subscriptions: new Map(), user: null }
    client.addEventListener('message', ({ data }) => {
      const received = parse(data)
      COMMANDS[received.command]?.(session, received)
    })
    client.addEventListener('close', () => sessions.delete(session))
  }),
]
