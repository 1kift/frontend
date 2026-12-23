// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAccessToken, useAuthStore } from './auth.store'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('useAuthStore', () => {
  it('HTTP로 IP 주소에 접속해 randomUUID가 없어도 로그인하고 새 탭에서 두 토큰을 읽는다', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    const store = useAuthStore()
    const tokens = { accessToken: 'a1', refreshToken: 'r1' }

    store.setTokens(tokens)

    expect(store.isLoggedIn).toBe(true)
    expect(useAuthStore(createPinia())).toMatchObject(tokens)
    const { session } = store
    store.setTokens(tokens)
    expect(store.session).not.toBe(session)
  })

  it('다른 탭과 두 토큰을 함께 교체하되 같은 로그인의 결제 세션은 유지한다', () => {
    const store = useAuthStore()
    const first = { accessToken: 'a1', refreshToken: 'r1' }
    const next = { accessToken: 'a2', refreshToken: 'r2' }
    store.setTokens(first)
    const secondTab = useAuthStore(createPinia())
    expect(secondTab).toMatchObject(first)
    const { session } = secondTab
    store.rotateTokens(next)
    secondTab.syncToken()
    expect(secondTab).toMatchObject({ ...next, session })
    store.setTokens(first)
    secondTab.syncToken()
    expect(secondTab.session).not.toBe(session)
    store.clear()
    secondTab.syncToken()
    expect(secondTab).toMatchObject({ accessToken: null, refreshToken: null })
    expect(useAuthStore(createPinia()).isLoggedIn).toBe(false)
  })

  it('저장할 수 없을 때 동기화해도 메모리의 두 토큰을 지우지 않는다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    const store = useAuthStore()
    const tokens = { accessToken: 'a1', refreshToken: 'r1' }
    store.setTokens(tokens)
    store.syncToken()
    expect(store).toMatchObject(tokens)
  })

  it('처음에는 로그인하지 않은 상태다', () => {
    expect(useAuthStore().isLoggedIn).toBe(false)
    expect(getAccessToken()).toBeNull()
  })

  it('토큰은 새로고침하거나 새 탭을 열어도 남는다 (localStorage, ADR-006)', () => {
    useAuthStore().setAccessToken('tok')
    expect(localStorage.getItem('kift.accessToken')).toBe('tok')
    setActivePinia(createPinia()) // 새로고침, 새 탭
    expect(useAuthStore().isLoggedIn).toBe(true)
    expect(getAccessToken()).toBe('tok')
  })

  it('다른 탭이 저장소를 바꾸면 syncToken으로 따라간다. 바뀐 것이 없으면 그대로 둔다', () => {
    const store = useAuthStore()
    localStorage.setItem('kift.accessToken', 'tok') // 다른 탭에서 로그인
    store.syncToken()
    expect([store.accessToken, store.session]).toEqual(['tok', 1])
    store.syncToken()
    expect(store.session).toBe(1)
    localStorage.removeItem('kift.accessToken') // 다른 탭에서 로그아웃
    store.syncToken()
    expect([store.isLoggedIn, store.session]).toEqual([false, 2])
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
