// 액세스 토큰 보관: Pinia + 새로고침과 새 탭 대비 localStorage (ADR-006). 바깥에는 useAuth와 getAccessToken만 공개한다.
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

const STORAGE_KEY = 'kift.accessToken'

// 브라우저 설정에 따라 localStorage가 막혀 있으면 오류를 던진다. 그때는 그 탭에서 새로고침 전까지만 로그인이 유지된다.
function readStoredToken() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function storeToken(token) {
  try {
    if (token === null) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, token)
  } catch {
    // 저장하지 못해도 메모리의 토큰으로 계속 쓴다.
  }
}

export const useAuthStore = defineStore('auth', () => {
  const accessToken = ref(readStoredToken())
  // 로그인·로그아웃할 때마다 바뀌는 번호. 내 정보의 쿼리 키에 넣어 이전 사람의 캐시를 쓰지 않게 한다.
  const session = ref(0)
  const isLoggedIn = computed(() => accessToken.value !== null)
  const loginExpired = ref(false) // 로그아웃한 것이 아니라 만료돼서 로그인이 풀렸는지

  function applyToken(token, expired = false) {
    accessToken.value = token
    loginExpired.value = expired
    session.value += 1
  }

  function replaceToken(token, { expired = false } = {}) {
    applyToken(token, expired)
    storeToken(token)
  }

  /** 다른 탭이 저장소를 바꿨을 때 이 탭도 맞춘다. 저장소에는 다시 쓰지 않는다. */
  function syncToken() {
    const token = readStoredToken()
    if (token !== accessToken.value) applyToken(token)
  }

  return {
    accessToken,
    session,
    isLoggedIn,
    loginExpired,
    setAccessToken: (token) => replaceToken(token),
    clear: () => replaceToken(null),
    expire: () => replaceToken(null, { expired: true }),
    syncToken,
  }
})

/** 지금 액세스 토큰. 로그인하지 않았으면 null. pinia를 등록한 뒤에는 컴포넌트 밖에서도 부를 수 있다. */
export function getAccessToken() {
  return useAuthStore().accessToken
}
