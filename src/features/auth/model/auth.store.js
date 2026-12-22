// 같은 로그인에서 교체한 두 토큰을 한 번에 읽고 쓴다 (ADR-006).
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { storedLoginSchema } from '../api/auth.schema'

const STORAGE_KEY = 'kift.auth'
const LEGACY_KEY = 'kift.accessToken'

// HTTP로 IP 주소에 접속하면 randomUUID가 없다. 로그인 구분자는 탭끼리 비교할 때만 쓴다.
function createLoginId() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
}

// 이전 버전에서 로그인했다면 액세스 토큰이 만료될 때까지만 쓸 수 있다.
function legacyLogin(accessToken) {
  return accessToken ? { accessToken, refreshToken: null, loginId: null } : null
}

function readLogin() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return legacyLogin(localStorage.getItem(LEGACY_KEY))
    return storedLoginSchema.safeParse(JSON.parse(raw)).data ?? null
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const login = shallowRef(readLogin())
  const accessToken = computed(() => login.value?.accessToken ?? null)
  const refreshToken = computed(() => login.value?.refreshToken ?? null)
  let memoryOnly = false
  // 로그인·로그아웃할 때마다 바뀌는 번호. 내 정보의 쿼리 키에 넣어 이전 사람의 캐시를 쓰지 않게 한다.
  const session = ref(0)
  const isLoggedIn = computed(() => accessToken.value !== null)
  const loginExpired = ref(false) // 로그아웃한 것이 아니라 만료돼서 로그인이 풀렸는지

  function applyLogin(next, expired = false) {
    const sameLogin = next?.loginId && next.loginId === login.value?.loginId
    login.value = next
    loginExpired.value = expired
    // 주문·결제의 쿼리 키에 쓰인다. 토큰만 바뀌었을 때 POST가 다시 실행되면 안 된다.
    if (!sameLogin) session.value += 1
  }

  function replaceLogin(next, expired = false) {
    applyLogin(next, expired)
    try {
      if (next?.loginId) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        localStorage.removeItem(LEGACY_KEY)
      } else {
        localStorage.removeItem(STORAGE_KEY)
        if (next) localStorage.setItem(LEGACY_KEY, next.accessToken)
        else localStorage.removeItem(LEGACY_KEY)
      }
      memoryOnly = false
    } catch {
      // 저장소가 막히거나 가득 차면 이 탭에서만 유지한다.
      memoryOnly = true
    }
  }

  /** 다른 탭이 저장소를 바꿨을 때 이 탭도 맞춘다. 저장소에는 다시 쓰지 않는다. */
  function syncToken() {
    if (memoryOnly) return
    const next = readLogin()
    const current = login.value
    if (next?.loginId === current?.loginId && next?.accessToken === current?.accessToken &&
        next?.refreshToken === current?.refreshToken) return
    applyLogin(next)
  }

  return {
    accessToken,
    refreshToken,
    session,
    isLoggedIn,
    loginExpired,
    setAccessToken: (token) => replaceLogin(legacyLogin(token)),
    setTokens: (tokens) => replaceLogin({ ...tokens, loginId: createLoginId() }),
    rotateTokens: (tokens) => replaceLogin({ ...tokens, loginId: login.value.loginId }),
    clear: () => replaceLogin(null),
    expire: () => replaceLogin(null, true),
    syncToken,
  }
})

/** 지금 액세스 토큰. 로그인하지 않았으면 null. pinia를 등록한 뒤에는 컴포넌트 밖에서도 부를 수 있다. */
export function getAccessToken() {
  return useAuthStore().accessToken
}
