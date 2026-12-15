// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAccessToken, useAuthStore } from './auth.store'

beforeEach(() => {
  sessionStorage.clear()
  setActivePinia(createPinia())
})
afterEach(() => vi.restoreAllMocks())

describe('useAuthStore', () => {
  it('처음에는 로그인하지 않은 상태다', () => {
    expect(useAuthStore().isLoggedIn).toBe(false)
    expect(getAccessToken()).toBeNull()
  })

  it('토큰은 새로고침해도 남는다 (sessionStorage, ADR-006)', () => {
    useAuthStore().setAccessToken('tok')
    setActivePinia(createPinia()) // 새로고침
    expect(useAuthStore().isLoggedIn).toBe(true)
    expect(getAccessToken()).toBe('tok')
  })

  it('clear하면 저장한 토큰도 지운다', () => {
    useAuthStore().setAccessToken('tok')
    useAuthStore().clear()
    expect(getAccessToken()).toBeNull()
    setActivePinia(createPinia())
    expect(useAuthStore().isLoggedIn).toBe(false)
  })

  it('저장소를 쓸 수 없는 브라우저에서도 새로고침 전까지 로그인된다', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    useAuthStore().setAccessToken('tok')
    expect(getAccessToken()).toBe('tok')
  })
})
