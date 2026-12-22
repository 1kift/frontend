// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { delay, http, HttpResponse } from 'msw'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '@/mocks/server'
import { getAccessToken, useAuthStore } from '../model/auth.store'
import { useLogin } from './useLogin'

const ACCOUNT = { email: 'user1@gmail.com', password: 'asdf1234' }

function setup() {
  let result
  const pinia = createPinia()
  setActivePinia(pinia)
  // 앱과 같은 기본값: 변경 요청은 자동으로 다시 보내지 않는다 (src/app/providers)
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: 0 } } })
  mount(
    {
      setup() {
        result = useLogin()
        return () => null
      },
    },
    { global: { plugins: [pinia, [VueQueryPlugin, { queryClient }]] } },
  )
  return result
}

beforeEach(() => localStorage.clear())

describe('useLogin', () => {
  it('성공하면 토큰을 보관하고 true. 화면이 바뀔 때까지 잠긴 채로 둔다', async () => {
    const { login, loggingIn, errorMessage } = setup()
    await expect(login(ACCOUNT)).resolves.toBe(true)
    expect(getAccessToken()).toEqual(expect.any(String))
    expect(useAuthStore().refreshToken).toEqual(expect.any(String))
    expect(errorMessage.value).toBeNull()
    expect(loggingIn.value).toBe(true)
  })

  it('틀리면 false와 문구를 주고 다시 누를 수 있게 풀린다', async () => {
    const { login, loggingIn, errorMessage } = setup()
    await expect(login({ ...ACCOUNT, password: 'wrong123' })).resolves.toBe(false)
    expect(getAccessToken()).toBeNull()
    expect(errorMessage.value).toBe('이메일 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.')
    expect(loggingIn.value).toBe(false)
    await expect(login(ACCOUNT)).resolves.toBe(true)
    expect(errorMessage.value).toBeNull()
  })

  it('요청 중에 다시 눌러도 한 번만 보낸다', async () => {
    let count = 0
    server.use(
      http.post('*/api/v1/auth/login', async () => {
        count += 1
        await delay(20)
        return HttpResponse.json({ success: true, data: { accessToken: 'tok', refreshToken: 'refresh' } })
      }),
    )
    const { login } = setup()
    const first = login(ACCOUNT)
    await expect(login(ACCOUNT)).resolves.toBe(false)
    await expect(first).resolves.toBe(true)
    expect(count).toBe(1)
  })
})
