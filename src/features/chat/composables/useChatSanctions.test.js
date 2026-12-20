// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { useAuth } from '@/features/auth'
import { useChatSanctions } from './useChatSanctions'

const ok = (data) => HttpResponse.json({ success: true, data })
const denied = (status) => HttpResponse.json({
  success: false, error: { code: status === 401 ? 'UNAUTHORIZED' : 'FORBIDDEN', message: '접근 불가' },
}, { status })
const path = '*/api/v1/admin/chats/sanctions'
const me = '*/api/v1/users/me'
let wrapper
afterEach(() => {
  wrapper?.unmount()
  sessionStorage.clear()
})

function setup(role) {
  if (role) sessionStorage.setItem('kift.accessToken', 'mock-chat-session')
  const list = vi.fn(({ request }) => {
    const page = Number(new URL(request.url).searchParams.get('page'))
    return ok({
      content: [{ id: 7 + page, chatId: 'chat-' + page, nickname: '별사탕', sanctionType: 'WARNING', reason: 'SPAM' }],
      page, hasNext: page === 0,
    })
  })
  const evidence = vi.fn(() => ok({ chatId: 'chat-0', content: '원문' }))
  server.use(
    http.get(me, () => role ? ok({ role, email: 'test@example.com', nickname: '테스트', name: '테스트', phone: '' }) : denied(401)),
    http.get(path, list),
    http.get(path + '/7/evidence', evidence),
  )
  let state
  wrapper = mount({
    setup() {
      state = { ...useChatSanctions(), logout: useAuth().logout }
      return () => null
    },
  }, { global: { plugins: [createPinia(), [VueQueryPlugin, { queryClient: new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  }) }]] } })
  return { ...state, list, evidence }
}

describe('채팅 제재 조회', () => {
  it.each(['USER', null, 'UNKNOWN'])('%s 계정은 목록과 원문을 요청하지 않는다', async (role) => {
    const state = setup(role)
    await vi.waitFor(() => expect(state.loading.value).toBe(false))
    expect(state.isAdmin.value).toBe(false)
    expect(state.sanctionedUsers.value).toEqual([])
    state.select('7')
    expect(state.list).not.toHaveBeenCalled()
    expect(state.evidence).not.toHaveBeenCalled()
  })

  it('관리자에게만 목록을 주고 선택한 제재의 원문만 불러온다', async () => {
    const state = setup('ADMIN')
    await vi.waitFor(() => expect(state.sanctionedUsers.value).toHaveLength(1))
    expect(state.isAdmin.value).toBe(true)
    expect(state.sanctionedUsers.value[0]).toMatchObject({ id: '7', type: 'WARNING', reason: 'SPAM' })
    state.select('99')
    expect(state.evidence).not.toHaveBeenCalled()
    state.select('7')
    await vi.waitFor(() => expect(state.sanctionedUsers.value[0].content).toBe('원문'))
    expect(state.evidence).toHaveBeenCalledOnce()
    state.select(null)
    expect(state.sanctionedUsers.value[0].content).toBeUndefined()
    expect(state.hasNext.value).toBe(true)
    state.loadMore()
    await vi.waitFor(() => expect(state.sanctionedUsers.value.map(user => user.id)).toEqual(['7', '8']))
    expect(state.hasNext.value).toBe(false)
  })

  it.each([401, 403])('원문 요청이 %i로 거부되면 기존 목록도 숨긴다', async (status) => {
    const state = setup('ADMIN')
    state.evidence.mockImplementation(() => denied(status))
    await vi.waitFor(() => expect(state.sanctionedUsers.value).toHaveLength(1))
    state.select('7')
    await vi.waitFor(() => expect(state.isAdmin.value).toBe(false))
    expect(state.sanctionedUsers.value).toEqual([])
    expect(state.evidence).toHaveBeenCalledOnce()
  })

  it('다른 채팅의 원문은 노출하지 않는다', async () => {
    const state = setup('ADMIN')
    state.evidence.mockImplementation(() => ok({ chatId: 'other', content: '다른 원문' }))
    await vi.waitFor(() => expect(state.sanctionedUsers.value).toHaveLength(1))
    state.select('7')
    await vi.waitFor(() => expect(state.sanctionedUsers.value[0].errorMessage).toBeTruthy())
    expect(state.sanctionedUsers.value[0].content).toBeUndefined()
  })

  it('목록 서버 오류와 권한 거부를 구분하고 다시 조회한다', async () => {
    const state = setup('ADMIN')
    state.list.mockImplementationOnce(() => new HttpResponse(null, { status: 503 }))
    await vi.waitFor(() => expect(state.errorMessage.value).toBeTruthy())
    expect(state.isAdmin.value).toBe(true)
    expect(state.sanctionedUsers.value).toEqual([])
    state.retry()
    await vi.waitFor(() => expect(state.sanctionedUsers.value).toHaveLength(1))
    expect(state.errorMessage.value).toBeNull()
    state.list.mockImplementationOnce(() => denied(403))
    state.loadMore()
    await vi.waitFor(() => expect(state.isAdmin.value).toBe(false))
    expect(state.sanctionedUsers.value).toEqual([])
    expect(state.hasNext.value).toBe(false)
  })

  it('로그아웃하면 목록과 원문을 지운다', async () => {
    const state = setup('ADMIN')
    await vi.waitFor(() => expect(state.sanctionedUsers.value).toHaveLength(1))
    state.select('7')
    await vi.waitFor(() => expect(state.sanctionedUsers.value[0].content).toBe('원문'))
    state.logout()
    await vi.waitFor(() => expect(state.loading.value).toBe(false))
    expect(state.isAdmin.value).toBe(false)
    expect(state.sanctionedUsers.value).toEqual([])
    expect(state.list).toHaveBeenCalledOnce()
  })
})
