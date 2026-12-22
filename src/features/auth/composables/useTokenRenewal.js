import { serverNow } from '@/shared/lib/server-time'
import { logout, reissue } from '../api/auth.api'
import { needsRenewal } from '../model/auth.model'

/** 로그아웃은 로컬에서 즉시 끝낸다. 회수 요청이 실패해도 로그인을 복원하거나 재시도하지 않는다. */
export function revokeToken(refreshToken) {
  if (refreshToken) logout(refreshToken).catch(() => {})
}

/** installAuth에서 앱마다 한 번 만든다. 같은 로그인에서 나온 만료 응답들은 한 요청만 기다린다. */
export function useTokenRenewal(store) {
  let pending = null

  async function rotate(token, session) {
    // 다른 탭이 잠금을 잡고 있는 동안 바뀐 로그인과 토큰을 먼저 반영한다.
    store.syncToken()
    if (store.session !== session) return false
    if (store.accessToken !== token) return true
    const previous = store.refreshToken
    if (!previous) return false

    let next
    try {
      next = await reissue(previous)
    } catch (error) {
      store.syncToken()
      if (store.session !== session) return false
      if (store.refreshToken !== previous) return true
      throw error
    }
    store.syncToken()
    if (store.session !== session) {
      // 요청 중 로그아웃하면 서버가 이미 이전 토큰을 소비했을 수 있다.
      revokeToken(next.refreshToken)
      return false
    }
    if (store.refreshToken === previous) store.rotateTokens(next)
    return true
  }

  function refresh(token, session) {
    if (pending?.session === session) return pending.promise
    const work = () => rotate(token, session)
    const result = navigator.locks ? navigator.locks.request('kift.auth.reissue', work) : work()
    const promise = result.finally(() => {
      if (pending?.promise === promise) pending = null
    })
    pending = { session, promise }
    return promise
  }

  return {
    getSession: () => store.session,
    shouldRefresh: (token) => Boolean(store.refreshToken) &&
      (pending?.session === store.session || needsRenewal(token, serverNow())),
    refresh,
  }
}
