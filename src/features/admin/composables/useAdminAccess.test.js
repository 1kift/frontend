// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { useAuth } from '@/features/auth'
import { useAdminAccess } from './useAdminAccess'

let wrapper
afterEach(() => {
  wrapper.unmount()
  sessionStorage.clear()
})

function respondMe(respond) {
  server.use(http.get('*/api/v1/users/me', respond))
}
const meOf = (role) => () =>
  HttpResponse.json({ success: true, data: { email: 'a@b.co', name: '이름', nickname: '닉네임', phone: '', role } })

function setup() {
  sessionStorage.setItem('kift.accessToken', 'token')
  let state
  const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  wrapper = mount(
    {
      setup() {
        state = { ...useAdminAccess(), logout: useAuth().logout }
        return () => null
      },
    },
    { global: { plugins: [createPinia(), [VueQueryPlugin, { queryClient }]] } },
  )
  return state
}

describe('useAdminAccess', () => {
  it('내 정보를 확인하기 전에는 관리자로 보지 않는다', async () => {
    respondMe(meOf('ADMIN'))
    const { isAdmin, loading } = setup()
    expect([isAdmin.value, loading.value]).toEqual([false, true])
    await vi.waitFor(() => expect(isAdmin.value).toBe(true))
    expect(loading.value).toBe(false)
  })

  it('일반 회원은 관리자가 아니고, 오류도 아니다', async () => {
    respondMe(meOf('USER'))
    const { isAdmin, loading, errorMessage } = setup()
    await vi.waitFor(() => expect(loading.value).toBe(false))
    expect(isAdmin.value).toBe(false)
    expect(errorMessage.value).toBeNull()
  })

  it('내 정보를 불러오지 못하면 안내하고, 다시 시도할 수 있다', async () => {
    respondMe(() => HttpResponse.json({ success: false, error: { code: 'INTERNAL_ERROR', message: '' } }, { status: 500 }))
    const { isAdmin, loading, errorMessage, retry } = setup()
    await vi.waitFor(() => expect(errorMessage.value).toBe('관리자인지 확인하지 못했어요. 다시 시도해 주세요.'))
    expect([isAdmin.value, loading.value]).toEqual([false, false])
    respondMe(meOf('ADMIN'))
    retry()
    await vi.waitFor(() => expect(isAdmin.value).toBe(true))
    expect(errorMessage.value).toBeNull()
  })

  it('로그아웃하면 바로 관리자가 아니게 된다', async () => {
    respondMe(meOf('ADMIN'))
    const { isAdmin, logout } = setup()
    await vi.waitFor(() => expect(isAdmin.value).toBe(true))
    logout()
    expect(isAdmin.value).toBe(false)
  })
})
