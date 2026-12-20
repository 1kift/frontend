// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { server } from '@/mocks/server'
import { SANCTION_TYPE } from '../model/admin.model'
import { useAdminChats } from './useAdminChats'

const ok = (data) => HttpResponse.json({ success: true, data })
const fail = (status, code) =>
  HttpResponse.json({ success: false, error: { code, message: '', errors: [] } }, { status })
const chatOf = (chatId, nickname, createdAt) => ({ chatId, nickname, content: `${nickname}의 글`, createdAt, role: 'USER' })
const CHATS = [chatOf('c1', '먼저', '2026-12-04T12:00:00'), chatOf('c2', '나중', '2026-12-04T12:01:00')]
const SANCTION = { id: 7, chatId: 'c1', nickname: '먼저', sanctionType: 'BAN', reason: 'SPAM', active: true }
const CHAT = { chatId: 'c1', nickname: '먼저' }

let wrapper
afterEach(() => {
  wrapper.unmount()
  sessionStorage.clear()
})

function setup({ role = 'ADMIN', chats = CHATS, sanctions = [SANCTION], result = SANCTION } = {}) {
  sessionStorage.setItem('kift.accessToken', 'token')
  const reads = { chats: 0, sanctions: 0, evidence: 0 }
  const writes = []
  const record = async ({ request }) => {
    const body = await request.json().catch(() => null)
    writes.push([new URL(request.url).pathname.replace('/api/v1/admin/chats', ''), body])
    return ok(result)
  }
  server.use(
    http.get('*/api/v1/users/me', () => ok({ email: 'a@b.co', name: '이름', nickname: '닉네임', phone: '', role })),
    http.get('*/api/v1/chats', () => {
      reads.chats += 1
      return ok(chats)
    }),
    http.get('*/api/v1/admin/chats/sanctions', () => {
      reads.sanctions += 1
      return ok({ content: sanctions, page: 0, hasNext: false })
    }),
    http.get('*/api/v1/admin/chats/sanctions/:id/evidence', () => {
      reads.evidence += 1
      return ok({ chatId: 'c1', nickname: '먼저', content: '원문이에요', sentAt: '2026-12-04T12:00:00' })
    }),
    http.post('*/api/v1/admin/chats/messages/:chatId/:action', record),
    http.post('*/api/v1/admin/chats/sanctions/:id/revoke', record),
  )
  let state
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  const enabled = ref(role === 'ADMIN')
  wrapper = mount(
    {
      setup() {
        state = useAdminChats({ enabled: computed(() => enabled.value) })
        return () => null
      },
    },
    { global: { plugins: [createPinia(), [VueQueryPlugin, { queryClient }]] } },
  )
  return { ...state, reads, writes }
}

async function loaded(options) {
  const state = setup(options)
  await vi.waitFor(() => expect([state.chats.items, state.sanctions.items]).not.toContain(null))
  return state
}

describe('useAdminChats 조회', () => {
  it('관리자가 아니면 아무것도 부르지 않는다', async () => {
    const { reads } = setup({ role: 'USER' })
    await flushPromises()
    await flushPromises()
    expect(reads).toEqual({ chats: 0, sanctions: 0, evidence: 0 })
  })

  it('최근 채팅을 최신순으로 주고, 제재 목록을 함께 준다', async () => {
    const { chats, sanctions } = await loaded()
    expect(chats.items.map((chat) => chat.nickname)).toEqual(['나중', '먼저'])
    expect(sanctions.items).toEqual([expect.objectContaining({ id: '7', type: 'BAN', opened: false })])
  })

  it('불러오는 중에는 제재가 없다고 하지 않는다', async () => {
    const { sanctions } = setup({ sanctions: [] })
    expect(sanctions.items).toBeNull()
    await vi.waitFor(() => expect(sanctions.items).toEqual([]))
    expect(sanctions.loading).toBe(false)
  })

  it('제재 목록을 못 불러오면 이유를 주고, 다시 시도하면 불러온다', async () => {
    const state = setup()
    server.use(http.get('*/api/v1/admin/chats/sanctions', () => fail(500, 'INTERNAL_ERROR'), { once: true }))
    await vi.waitFor(() => expect(state.sanctions.errorMessage).toContain('불러오지 못했어요'))
    expect(state.sanctions.items).toBeNull()
    state.sanctions.retry()
    await vi.waitFor(() => expect(state.sanctions.items).toHaveLength(1))
  })

  it('원문은 열 때만 불러오고, 다시 누르면 닫는다', async () => {
    const { sanctions, reads } = await loaded()
    expect(reads.evidence).toBe(0)
    sanctions.toggleEvidence(sanctions.items[0])
    expect(sanctions.items[0].opened).toBe(true)
    await vi.waitFor(() => expect(sanctions.items[0].content).toBe('원문이에요'))
    sanctions.toggleEvidence(sanctions.items[0])
    expect(sanctions.items[0].opened).toBe(false)
  })

  it('새로고침은 두 목록을 다시 불러온다', async () => {
    const { refresh, refreshing, reads } = await loaded()
    await vi.waitFor(() => expect(refreshing.value).toBe(false))
    refresh()
    expect(refreshing.value).toBe(true)
    await vi.waitFor(() => expect(refreshing.value).toBe(false))
    expect(reads).toMatchObject({ chats: 2, sanctions: 2 })
  })

  it('다른 탭에 갔다 와도 저절로 다시 불러오지 않는다. 누르려던 줄이 밀린다', async () => {
    const { refreshing, reads } = await loaded()
    await vi.waitFor(() => expect(refreshing.value).toBe(false))
    window.dispatchEvent(new Event('visibilitychange'))
    expect(refreshing.value).toBe(false)
    await flushPromises()
    expect(reads).toMatchObject({ chats: 1, sanctions: 1 })
  })
})

describe('useAdminChats 변경', () => {
  it('숨기면 알리고 최근 채팅을 다시 불러온다', async () => {
    const { hide, askHide, notice, reads, writes } = await loaded()
    askHide(CHAT)
    expect(writes).toEqual([])
    await hide.submit()
    expect(writes).toEqual([['/messages/c1/hide', null]])
    expect([hide.open, notice.value]).toEqual([false, '먼저 님의 채팅을 숨겼어요.'])
    await vi.waitFor(() => expect(reads.chats).toBe(2))
  })

  it('이유를 고르지 않으면 제재를 보내지 않는다', async () => {
    const { sanction, askSanction, submitSanction, reason, reasonErrorMessage, writes } = await loaded()
    askSanction(CHAT, SANCTION_TYPE.BAN)
    await submitSanction()
    expect([sanction.open, reasonErrorMessage.value, writes]).toEqual([true, '이유를 골라 주세요.', []])
    reason.value = 'ABUSE'
    await flushPromises()
    expect(reasonErrorMessage.value).toBeNull()
  })

  it('경고와 정지는 이유와 함께 보내고, 제재 목록을 다시 불러온다', async () => {
    const { sanction, askSanction, submitSanction, reason, notice, reads, writes } = await loaded()
    askSanction(CHAT, SANCTION_TYPE.BAN)
    reason.value = 'ABUSE'
    await submitSanction()
    expect(writes).toEqual([['/messages/c1/bans', { reason: 'ABUSE' }]])
    expect([sanction.open, notice.value]).toEqual([false, '먼저 님을 정지했어요.'])
    await vi.waitFor(() => expect(reads.sanctions).toBe(2))
    // 다음 제재에는 앞에서 고른 이유가 남지 않는다.
    askSanction(CHAT, SANCTION_TYPE.WARNING)
    expect([reason.value, notice.value]).toEqual(['', null])
  })

  it('경고가 쌓여 정지되면 정지됐다고 알린다', async () => {
    const { askSanction, submitSanction, reason, notice, writes } = await loaded()
    askSanction(CHAT, SANCTION_TYPE.WARNING)
    reason.value = 'SPAM'
    await submitSanction()
    expect(writes).toEqual([['/messages/c1/warnings', { reason: 'SPAM' }]])
    expect(notice.value).toBe('먼저 님의 경고가 쌓여서 정지됐어요.')
  })

  it('성공으로 와도 제재가 걸려 있지 않으면 제재했다고 하지 않는다', async () => {
    const { sanction, askSanction, submitSanction, reason, notice } = await loaded({
      result: { ...SANCTION, active: false },
    })
    askSanction(CHAT, SANCTION_TYPE.BAN)
    reason.value = 'SPAM'
    await submitSanction()
    expect([sanction.open, notice.value]).toEqual([true, null])
    expect(sanction.errorMessage).toContain('다른 채팅')
  })

  it('실패해도 서버에는 반영됐을 수 있어서 제재 목록을 다시 불러온다', async () => {
    const { sanction, askSanction, submitSanction, reason, reads } = await loaded()
    server.use(http.post('*/api/v1/admin/chats/messages/:chatId/bans', () => fail(409, 'CONFLICT')))
    askSanction(CHAT, SANCTION_TYPE.BAN)
    reason.value = 'SPAM'
    await submitSanction()
    expect(sanction.errorMessage).toContain('이미 정지된 회원')
    await vi.waitFor(() => expect(reads.sanctions).toBe(2))
  })

  it('제재를 해제하면 알리고 제재 목록을 다시 불러온다', async () => {
    const { sanctions, revoke, askRevoke, notice, reads, writes } = await loaded()
    askRevoke(sanctions.items[0])
    await revoke.submit()
    expect(writes).toEqual([['/sanctions/7/revoke', null]])
    expect([revoke.open, notice.value]).toEqual([false, '먼저 님의 정지를 해제했어요.'])
    await vi.waitFor(() => expect(reads.sanctions).toBe(2))
  })
})
