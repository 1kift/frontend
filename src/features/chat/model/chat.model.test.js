import { describe, expect, it } from 'vitest'
import { applyChatEvent, CHAT_EVENT, chatSendErrorMessage, isLoginError, isRejected } from './chat.model'

const message = (id, content = '안녕하세요') => ({ id, nickname: '다람쥐', content })
const arrive = (id) => ({ type: CHAT_EVENT.MESSAGE, message: message(id) })

describe('applyChatEvent', () => {
  it('새 메시지는 맨 뒤에 붙이고, 이미 있는 메시지는 다시 붙이지 않는다', () => {
    const messages = [message('1')]
    expect(applyChatEvent(messages, arrive('2')).map(({ id }) => id)).toEqual(['1', '2'])
    expect(applyChatEvent(messages, arrive('1'))).toBe(messages)
  })

  it('가려진 채로 불러온 메시지를 원문으로 되돌리지 않는다', () => {
    const masked = [message('1', '*****')]
    expect(applyChatEvent(masked, arrive('1'))).toEqual(masked)
  })

  it('200개까지만 두고 오래된 것부터 버린다', () => {
    const full = Array.from({ length: 200 }, (_, index) => message(String(index)))
    const next = applyChatEvent(full, arrive('new'))
    expect(next).toHaveLength(200)
    expect(next[0].id).toBe('1')
    expect(next.at(-1).id).toBe('new')
  })

  it('숨긴 메시지는 지우고 가린 메시지는 내용만 바꾼다', () => {
    const messages = [message('1'), message('2')]
    expect(applyChatEvent(messages, { type: CHAT_EVENT.HIDDEN, id: '1' })).toEqual([message('2')])
    expect(applyChatEvent(messages, { type: CHAT_EVENT.MASKED, id: '1' })).toEqual([
      message('1', '*****'),
      message('2'),
    ])
  })
})

describe('전송 실패', () => {
  it.each(['UNAUTHORIZED', 'TOKEN_EXPIRED'])('%s는 다시 로그인해야 하는 실패다', (code) => {
    expect(isLoginError({ code })).toBe(true)
    expect(isRejected({ code })).toBe(true)
  })

  it.each(['CHAT_PUBLISH_FAILED', 'CHAT_STORAGE_FAILED', 'INTERNAL_ERROR', '처음 보는 코드'])(
    '%s는 보내졌는지 알 수 없어서 다시 보내라고 하지 않는다',
    (code) => {
      expect(isRejected({ code })).toBe(false)
      expect(chatSendErrorMessage({ code })).toBe('메시지가 보내졌는지 확인하지 못했어요. 채팅 목록을 확인해 주세요.')
    },
  )

  it.each([
    ['CHAT_RATE_LIMITED', 'WARNING', '메시지를 너무 빨리 보냈어요. 잠시 뒤에 다시 보내 주세요.'],
    ['CHAT_SANCTIONED', 'WARNING', '지금은 채팅할 수 없어요. 잠시 뒤에 다시 보내 주세요.'],
    ['CHAT_RATE_LIMITED', 'BAN', '채팅이 정지됐어요. 관리자만 풀 수 있어요.'],
    ['CHAT_SANCTIONED', 'BAN', '채팅이 정지됐어요. 관리자만 풀 수 있어요.'],
  ])('제재(%s, %s)를 안내한다', (code, sanctionType, text) => {
    expect(isRejected({ code })).toBe(true)
    expect(chatSendErrorMessage({ code, sanctionType })).toBe(text)
  })

  it('내용이 잘못된 것과 서버가 검사하지 못한 것을 구분한다', () => {
    expect(chatSendErrorMessage({ code: 'VALIDATION_ERROR' })).toBe('보낼 수 없는 메시지예요. 내용을 고쳐 주세요.')
    expect(chatSendErrorMessage({ code: 'CHAT_RATE_LIMIT_UNAVAILABLE' })).toBe(
      '메시지를 보내지 못했어요. 잠시 뒤에 다시 보내 주세요.',
    )
  })
})
