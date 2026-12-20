// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { server } from '@/mocks/server'
import { MEMBER_FILTER } from '../model/admin.model'
import { useAdminMembers } from './useAdminMembers'

const MEMBER = {
  email: 'hong@example.com',
  name: '홍길동',
  nickname: '길동',
  phone: '01012345678',
  role: 'USER',
  deleted: false,
  createdAt: '2026-12-04T12:00:00',
  deletedAt: null,
}

let wrapper
afterEach(() => wrapper.unmount())

function setup({ enabled = ref(true), members = [MEMBER] } = {}) {
  const searches = []
  server.use(
    http.get('*/api/v1/users', ({ request }) => {
      const { name, withdrawn } = Object.fromEntries(new URL(request.url).searchParams)
      searches.push({ name, withdrawn })
      return HttpResponse.json({ success: true, data: { content: members, page: 0, hasNext: false } })
    }),
  )
  let state
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  wrapper = mount(
    {
      setup() {
        state = useAdminMembers({ enabled })
        return () => null
      },
    },
    { global: { plugins: [[VueQueryPlugin, { queryClient }]] } },
  )
  return { ...state, searches }
}

describe('useAdminMembers', () => {
  it('관리자인 것을 확인한 뒤에만 회원을 불러온다', async () => {
    const enabled = ref(false)
    const { list, searches } = setup({ enabled })
    await flushPromises()
    expect([list.items, searches]).toEqual([null, []])
    enabled.value = true
    await vi.waitFor(() => expect(list.items).toHaveLength(1))
    expect(list.items[0]).toMatchObject({ name: '홍길동', withdrawn: false, withdrawnAt: null })
  })

  it('검색 조건은 찾기를 누른 뒤에 쓴다', async () => {
    const { list, search, submitSearch, emptyMessage, searches } = setup({ members: [] })
    await vi.waitFor(() => expect(list.items).toEqual([]))
    expect(emptyMessage.value).toBe('아직 가입한 회원이 없어요.')
    search.value = { keyword: ' 홍길동 ', filter: MEMBER_FILTER.WITHDRAWN }
    await flushPromises()
    expect(searches).toHaveLength(1)
    submitSearch()
    await vi.waitFor(() => expect(searches).toHaveLength(2))
    expect(searches[1]).toEqual({ name: '홍길동', withdrawn: 'true' })
    expect(emptyMessage.value).toBe('찾는 회원이 없어요.')
  })
})
