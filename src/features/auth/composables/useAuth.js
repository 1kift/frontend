import { computed } from 'vue'
import { useAuthStore } from '../model/auth.store'

/** 로그인 상태와 로그아웃. 서버 로그아웃 API가 없어서 이 브라우저의 토큰만 지운다. 화면 이동은 페이지가 한다. */
export function useAuth() {
  const store = useAuthStore()
  return {
    session: computed(() => store.session),
    isLoggedIn: computed(() => store.isLoggedIn),
    loginExpired: computed(() => store.loginExpired),
    logout: () => store.clear(),
  }
}
