import { computed } from 'vue'
import { useAuthStore } from '../model/auth.store'
import { revokeToken } from './useTokenRenewal'

/** 로그인 상태와 로그아웃. 화면 이동은 페이지가 한다. */
export function useAuth() {
  const store = useAuthStore()
  return {
    session: computed(() => store.session),
    isLoggedIn: computed(() => store.isLoggedIn),
    loginExpired: computed(() => store.loginExpired),
    logout() {
      const { session, refreshToken } = store
      store.syncToken()
      // 아직 storage 이벤트가 오지 않았어도 최신 토큰을 회수한다. 다른 로그인은 건드리지 않는다.
      if (session !== store.session) {
        revokeToken(refreshToken)
        return
      }
      const current = store.refreshToken
      store.clear()
      revokeToken(current)
    },
  }
}
