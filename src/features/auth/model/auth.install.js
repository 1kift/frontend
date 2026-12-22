// 앱이 시작할 때 로그인 상태를 HTTP 클라이언트와 라우터에 연결한다 (src/app/main.js가 한 번 부른다).
import { watch } from 'vue'
import { setAuthTokenProvider, setUnauthorizedHandler } from '@/shared/api/http'
import { useTokenRenewal } from '../composables/useTokenRenewal'
import { getAccessToken, useAuthStore } from './auth.store'

const LOGIN_ROUTE = 'login'

const loginLocation = (redirect) => ({ name: LOGIN_ROUTE, query: { redirect } })

/** pinia를 등록한 뒤, router를 app에 등록하기 전에 부른다 (첫 화면에도 가드가 걸리게). */
export function installAuth({ router }) {
  const store = useAuthStore()

  setAuthTokenProvider(getAccessToken, useTokenRenewal(store))

  // 갱신할 수 없는 401만 여기까지 온다. 로그인 실패는 이 처리를 거치지 않는다.
  setUnauthorizedHandler(() => {
    const current = router.currentRoute.value
    if (current.name === LOGIN_ROUTE) return
    store.clear()
    router.replace(loginLocation(current.fullPath))
  })

  // 다른 탭에서 로그인, 로그아웃, 만료됐다. storage 이벤트는 바꾼 탭을 뺀 나머지 탭에만 온다.
  // 결제 화면(logoOnly)은 결제 중에 끊기지 않게 그대로 둔다.
  window.addEventListener('storage', () => {
    store.syncToken()
    const { meta, fullPath } = router.currentRoute.value
    if (!store.isLoggedIn && meta.requiresAuth && !meta.logoOnly) router.replace(loginLocation(fullPath))
  })

  // 공통 헤더의 조회(useQuietMeQuery)가 만료를 먼저 알아냈다. 로그인이 필요한 화면에서만 로그인 화면으로 보낸다.
  watch(
    () => store.loginExpired,
    (expired) => {
      const current = router.currentRoute.value
      if (expired && current.meta.requiresAuth) router.replace(loginLocation(current.fullPath))
    },
  )

  router.beforeEach((to) => {
    if (to.meta.requiresAuth && !store.isLoggedIn) return loginLocation(to.fullPath)
  })
}
