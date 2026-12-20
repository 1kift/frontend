// 실시간으로 온 것을 채팅 목록에 반영하는 규칙과, 전송 실패를 화면 문구로 바꾸는 규칙 (docs/API.md "채팅")

const MAX_MESSAGES = 200 // 채팅 서버가 보관하는 개수와 같다
const MASKED_CONTENT = '*****' // 최근 내역에서 서버가 가린 채팅도 이 글자로 온다

export const CHAT_EVENT = Object.freeze({ MESSAGE: 'message', HIDDEN: 'hidden', MASKED: 'masked' })

/**
 * @param {{ id: string, nickname: string, content: string }[]} messages 오래된 순
 * @param {{ type: string, message?: object, id?: string }} event MESSAGE는 message, HIDDEN과 MASKED는 id를 갖는다
 */
export function applyChatEvent(messages, event) {
  if (event.type === CHAT_EVENT.HIDDEN) return messages.filter(({ id }) => id !== event.id)
  if (event.type === CHAT_EVENT.MASKED) {
    return messages.map((item) => (item.id === event.id ? { ...item, content: MASKED_CONTENT } : item))
  }
  // 최근 내역과 실시간 구독에 같은 메시지가 함께 올 수 있다.
  if (messages.some(({ id }) => id === event.message.id)) return messages
  return [...messages, event.message].slice(-MAX_MESSAGES)
}

const LOGIN_ERRORS = ['UNAUTHORIZED', 'TOKEN_EXPIRED']
const SANCTION_ERRORS = ['CHAT_RATE_LIMITED', 'CHAT_SANCTIONED']
const REJECTED_MESSAGE = {
  UNAUTHORIZED: '로그인을 확인하지 못해서 보내지 못했어요. 잠시 뒤에 다시 보내 주세요.',
  TOKEN_EXPIRED: '로그인을 확인하지 못해서 보내지 못했어요. 잠시 뒤에 다시 보내 주세요.',
  VALIDATION_ERROR: '보낼 수 없는 메시지예요. 내용을 고쳐 주세요.',
  INVALID_MESSAGE_FORMAT: '보낼 수 없는 메시지예요. 내용을 고쳐 주세요.',
  CHAT_RATE_LIMITED: '메시지를 너무 빨리 보냈어요. 잠시 뒤에 다시 보내 주세요.',
  CHAT_SANCTIONED: '지금은 채팅할 수 없어요. 잠시 뒤에 다시 보내 주세요.',
  CHAT_RATE_LIMIT_UNAVAILABLE: '메시지를 보내지 못했어요. 잠시 뒤에 다시 보내 주세요.',
}

/** 로그인이 만료됐을 수 있는 실패인지 */
export function isLoginError({ code }) {
  return LOGIN_ERRORS.includes(code)
}

/** 서버가 받지 않은 것이 확실한 실패인지. 아니면 이미 보내졌을 수 있어서 다시 보내게 하지 않는다. */
export function isRejected({ code }) {
  return code in REJECTED_MESSAGE
}

export function chatSendErrorMessage({ code, sanctionType }) {
  if (SANCTION_ERRORS.includes(code) && sanctionType === 'BAN') return '채팅이 정지됐어요. 관리자만 풀 수 있어요.'
  return REJECTED_MESSAGE[code] ?? '메시지가 보내졌는지 확인하지 못했어요. 채팅 목록을 확인해 주세요.'
}
