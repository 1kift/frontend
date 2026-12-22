// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { getAccessToken, installAuth, useAuth } from '@/features/auth'
import { broadcastChat, chatSocket, connectedChatUsers, disconnectChats } from '@/mocks/handlers/chat'
import { server } from '@/mocks/server'
import { setAuthTokenProvider } from '@/shared/api/http'
import { useChatRoom } from './useChatRoom'

// 다시 연결할 때까지 기다리는 시간(1초부터)을 줄인다. waitFor가 50ms마다 보므로 끊긴 상태를 볼 수 있게 그보다 길게 둔다.
const getRetryDelay = vi.hoisted(() => vi.fn(() => 120))
vi.mock('@/shared/lib/retry', () => ({ getRetryDelay }))

setAuthTokenProvider(getAccessToken) // 앱에서는 installAuth가 한다

const response = (chatId, content = chatId) => ({
  chatId,
  nickname: '다람쥐',
  content,
  createdAt: '2026-12-20T12:00:00.123',
  role: 'USER',
})

let wrapper
afterEach(async () => {
  wrapper?.unmount()
  await vi.waitFor(() => expect(connectedChatUsers()).toEqual([]))
  localStorage.clear()
})

/** 최근 내역을 정하고 채팅을 연다. history는 배열이거나 MSW 응답을 만드는 함수다. */
function setup({ token = null, history = [], enabled = ref(true) } = {}) {
  if (token) localStorage.setItem('kift.accessToken', token)
  const getHistory = vi.fn(
    typeof history === 'function' ? history : () => HttpResponse.json({ success: true, data: history }),
  )
  server.use(http.get('*/api/v1/chats', getHistory))
  let chat
  wrapper = mount(
    {
      setup() {
        chat = { ...useChatRoom({ enabled }), ...useAuth() }
        return () => null
      },
    },
    {
      global: {
        plugins: [
          createPinia(),
          [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: 0 } } }) }],
        ],
      },
    },
  )
  return { ...chat, enabled, getHistory }
}

const ids = (chat) => chat.messages.value.map(({ id }) => id)
const connected = (chat) => vi.waitFor(() => expect(chat.connecting.value).toBe(false))
const USER = 'mock-token-user1%40gmail.com'

/** 이제부터 내 정보는 만료(401)로 답한다. */
const respondExpired = () =>
  server.use(
    http.get('*/api/v1/users/me', () =>
      HttpResponse.json({ success: false, error: { code: 'TOKEN_EXPIRED', message: '' } }, { status: 401 }),
    ),
  )

describe('읽기', () => {
  it('로그인하지 않아도 최근 내역과 새 메시지를 본다', async () => {
    const chat = setup({ history: [response('1'), response('2')] })
    expect(chat.connecting.value).toBe(true)
    await connected(chat)
    expect(connectedChatUsers()).toEqual([null])
    expect(chat.messages.value[0]).toEqual({ id: '1', nickname: '다람쥐', content: '1' })
    broadcastChat('/topic/chat', response('3'))
    broadcastChat('/topic/chat', response('2'))
    await vi.waitFor(() => expect(ids(chat)).toEqual(['1', '2', '3']))
    expect(chat.loginMessage.value).toBe('로그인하면 채팅할 수 있어요.')
  })

  it('내역을 불러오는 동안 온 메시지와 숨김·가림도 놓치지 않는다', async () => {
    let finish
    const waiting = new Promise((resolve) => {
      finish = resolve
    })
    const chat = setup({
      history: async () => {
        await waiting
        return HttpResponse.json({ success: true, data: [response('1'), response('2'), response('3')] })
      },
    })
    await vi.waitFor(() => expect(chat.getHistory).toHaveBeenCalled())
    broadcastChat('/topic/chat', response('4'))
    broadcastChat('/topic/chat/events', { eventType: 'CHAT_HIDDEN', chatId: '1' })
    broadcastChat('/topic/chat/events', { eventType: 'CHAT_MASKED', chatId: '2' })
    await vi.waitFor(() => expect(ids(chat)).toEqual(['4']))
    finish()
    await vi.waitFor(() => expect(ids(chat)).toEqual(['2', '3', '4']))
    expect(chat.messages.value[0].content).toBe('*****')
  })

  it('모양이 다른 메시지는 버리고 계속 받는다', async () => {
    const chat = setup()
    await connected(chat)
    broadcastChat('/topic/chat', { chatId: 'broken' })
    broadcastChat('/topic/chat/events', { eventType: 'UNKNOWN', chatId: '1' })
    broadcastChat('/topic/chat', response('1'))
    await vi.waitFor(() => expect(ids(chat)).toEqual(['1']))
  })

  it('내역을 불러오지 못해도 새 메시지는 받고, 실패를 알린다', async () => {
    const chat = setup({ history: () => new HttpResponse(null, { status: 503 }) })
    await vi.waitFor(() =>
      expect(chat.errorMessage.value).toBe('이전 채팅을 불러오지 못했어요. 새로 온 채팅부터 볼 수 있어요.'),
    )
    broadcastChat('/topic/chat', response('1'))
    await vi.waitFor(() => expect(ids(chat)).toEqual(['1']))
  })
})

describe('연결', () => {
  it('보일 때만 연결하고, 다시 보이면 내역을 새로 불러온다', async () => {
    const chat = setup({ enabled: ref(false) })
    expect(chat.getHistory).not.toHaveBeenCalled()
    chat.enabled.value = true
    await connected(chat)
    chat.enabled.value = false
    await vi.waitFor(() => expect(connectedChatUsers()).toEqual([]))
    chat.enabled.value = true
    await vi.waitFor(() => expect(chat.getHistory).toHaveBeenCalledTimes(2))
    await connected(chat)
    expect(connectedChatUsers()).toHaveLength(1)
  })

  it('끊기면 다시 연결하고, 끊긴 사이에 숨긴 메시지는 사라진다', async () => {
    const chat = setup({ history: [response('1'), response('2')] })
    await vi.waitFor(() => expect(ids(chat)).toEqual(['1', '2']))
    chat.getHistory.mockImplementation(() => HttpResponse.json({ success: true, data: [response('2'), response('3')] }))
    disconnectChats()
    await vi.waitFor(() => expect(chat.connecting.value).toBe(true))
    expect(ids(chat)).toEqual(['1', '2'])
    await vi.waitFor(() => expect(ids(chat)).toEqual(['2', '3']))
    expect(connectedChatUsers()).toHaveLength(1)
  })

  it('연결하지 못하면 실패한 횟수를 넘겨 점점 천천히 다시 연결하고, 가려지면 멈춘다', async () => {
    getRetryDelay.mockClear()
    server.use(chatSocket.addEventListener('connection', ({ client }) => client.close()))
    const chat = setup()
    await vi.waitFor(() => expect(getRetryDelay.mock.calls.slice(0, 3)).toEqual([[0], [1], [2]]))
    chat.enabled.value = false
    await nextTick()
    const attempts = getRetryDelay.mock.calls.length
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(getRetryDelay.mock.calls.length).toBe(attempts)
  })

  it('로그인이 만료됐으면 읽기 전용으로 다시 연결하고 로그인을 안내한다', async () => {
    const chat = setup({ token: 'expired', history: [response('1')] })
    await vi.waitFor(() => expect(ids(chat)).toEqual(['1']))
    expect(connectedChatUsers()).toEqual([null])
    expect(chat.loginMessage.value).toBe('로그인이 만료됐어요. 다시 로그인하면 채팅할 수 있어요.')
  })

  it('보는 중에 로그인이 만료되고 연결이 끊기면 읽기 전용으로 다시 연결한다', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    let refusing = true
    server.use(
      chatSocket.addEventListener('connection', ({ client }) => {
        if (refusing) client.close()
      }),
      http.get('*/api/v1/users/me', () => {
        refusing = false
        return HttpResponse.json({ success: false, error: { code: 'UNAUTHORIZED', message: '' } }, { status: 401 })
      }),
    )
    disconnectChats()
    await vi.waitFor(() => expect(connectedChatUsers()).toEqual([null]))
    expect(chat.loginMessage.value).toBe('로그인이 만료됐어요. 다시 로그인하면 채팅할 수 있어요.')
  })

  it('채팅 서버가 연결을 받지 않아도 로그인이 살아 있으면 만료라고 하지 않고 다시 연결한다', async () => {
    let refusing = true
    server.use(
      chatSocket.addEventListener('connection', ({ client }) => {
        if (refusing) client.close()
        refusing = false
      }),
    )
    const chat = setup({ token: USER })
    await connected(chat)
    expect(connectedChatUsers()).toEqual(['user1%40gmail.com'])
    expect(chat.loginMessage.value).toBeNull()
  })

  it('로그아웃하면 작성하던 글을 지우고 읽기 전용으로 다시 연결한다', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    expect(connectedChatUsers()).toEqual(['user1%40gmail.com'])
    chat.draft.value = '작성 중'
    chat.logout()
    await vi.waitFor(() => expect(connectedChatUsers()).toEqual([null]))
    expect(chat.draft.value).toBe('')
    expect(chat.loginMessage.value).toBe('로그인하면 채팅할 수 있어요.')
  })

  it('같은 로그인에서 토큰만 교체되면 새 토큰으로 연결하고 작성 중인 글을 유지한다', async () => {
    const tokens = { loginId: 'same', accessToken: USER, refreshToken: 'r1' }
    localStorage.setItem('kift.auth', JSON.stringify(tokens))
    const chat = setup()
    await connected(chat)
    installAuth({ router: { currentRoute: { value: { meta: {} } }, beforeEach() {} } })
    chat.draft.value = '작성 중'
    localStorage.setItem('kift.auth', JSON.stringify({ ...tokens, accessToken: USER + ':new', refreshToken: 'r2' }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'kift.auth' }))
    await vi.waitFor(() => expect(connectedChatUsers()).toEqual(['user1%40gmail.com:new']))
    expect(chat.draft.value).toBe('작성 중')
  })

  it('다른 탭에서 다른 계정으로 로그인하면 그 계정으로 다시 연결한다', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    localStorage.setItem('kift.accessToken', 'mock-token-user2%40gmail.com')
    installAuth({ router: { currentRoute: { value: { meta: {} } }, beforeEach() {} } })
    window.dispatchEvent(new StorageEvent('storage'))
    await vi.waitFor(() => expect(connectedChatUsers()).toEqual(['user2%40gmail.com']))
  })
})

describe('보내기', () => {
  it('보내면 입력을 비우고, 서버를 거쳐 온 내 메시지를 보여 준다', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    expect(chat.loginMessage.value).toBeNull()
    chat.draft.value = '안녕하세요: 반가워요\n!'
    chat.send(chat.draft.value)
    expect(chat.draft.value).toBe('')
    await vi.waitFor(() => expect(chat.messages.value).toHaveLength(1))
    expect(chat.messages.value[0]).toMatchObject({ nickname: 'user1', content: '안녕하세요: 반가워요\n!' })
  })

  it('연결되기 전에는 보내지 않고 작성하던 글을 남긴다', async () => {
    const chat = setup({ token: USER })
    chat.draft.value = '안녕'
    chat.send('안녕')
    expect(chat.draft.value).toBe('안녕')
    await connected(chat)
    expect(chat.messages.value).toEqual([])
  })

  it('서버가 받지 않았으면 이유를 알리고 보내려던 글을 돌려준다. 다시 보내면 안내를 지운다', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    chat.send('안녕')
    broadcastChat('/user/queue/errors', {
      code: 'CHAT_RATE_LIMITED',
      message: '채팅 전송이 일시적으로 제한되었습니다.',
      sanctionType: 'WARNING',
      expiresAt: '2026-12-20T12:00:30',
    })
    await vi.waitFor(() =>
      expect(chat.errorMessage.value).toBe('메시지를 너무 빨리 보냈어요. 잠시 뒤에 다시 보내 주세요.'),
    )
    expect(chat.draft.value).toBe('안녕')
    chat.send('안녕')
    expect(chat.errorMessage.value).toBeNull()
  })

  it('보내졌는지 알 수 없으면 글을 돌려주지 않는다 (두 번 보내지 않게)', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    chat.send('안녕')
    broadcastChat('/user/queue/errors', { code: 'CHAT_PUBLISH_FAILED', message: '확인할 수 없습니다.' })
    await vi.waitFor(() => expect(chat.errorMessage.value).toContain('확인하지 못했어요'))
    expect(chat.draft.value).toBe('')
  })

  it('그사이 새로 쓴 글은 돌려받은 글로 덮어쓰지 않는다', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    chat.send('첫 번째')
    chat.draft.value = '두 번째'
    broadcastChat('/user/queue/errors', { code: 'VALIDATION_ERROR', message: '' })
    await vi.waitFor(() => expect(chat.errorMessage.value).toBeTruthy())
    expect(chat.draft.value).toBe('두 번째')
  })

  it('접속 중에 로그인이 만료되면 연결은 두고 로그인을 안내한다', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    respondExpired()
    chat.send('안녕')
    broadcastChat('/user/queue/errors', { code: 'TOKEN_EXPIRED', message: '만료' })
    await vi.waitFor(() =>
      expect(chat.loginMessage.value).toBe('로그인이 만료됐어요. 다시 로그인하면 채팅할 수 있어요.'),
    )
    expect(chat.isLoggedIn.value).toBe(false) // 공통 헤더도 함께 바뀐다
    expect(chat.errorMessage.value).toBeNull()
    expect(chat.connecting.value).toBe(false)
    expect(chat.getHistory).toHaveBeenCalledOnce()
    broadcastChat('/topic/chat', response('1'))
    await vi.waitFor(() => expect(ids(chat)).toContain('1'))
  })

  it('채팅 서버만 로그인이 만료됐다고 하면 보내지 못했다고 알리고 글을 돌려준다', async () => {
    const chat = setup({ token: USER })
    await connected(chat)
    chat.send('안녕')
    broadcastChat('/user/queue/errors', { code: 'TOKEN_EXPIRED', message: '만료' })
    await vi.waitFor(() =>
      expect(chat.errorMessage.value).toBe('로그인을 확인하지 못해서 보내지 못했어요. 잠시 뒤에 다시 보내 주세요.'),
    )
    expect(chat.draft.value).toBe('안녕')
    expect(chat.loginMessage.value).toBeNull()
  })
})
