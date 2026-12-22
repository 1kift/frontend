import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { serverNow } from '@/shared/lib/server-time'
import { expiryCheckDelay } from '../model/auth.model'
import { useAuthStore } from '../model/auth.store'
import { checkAvailability, getMe, login, signup } from './auth.api'

const ME_RETRY_COUNT = 2

/** 로그인. POST라서 자동으로 다시 보내지 않는다 (AGENTS.md CRITICAL). 화면에서는 useLogin을 쓴다. */
export function useLoginMutation() {
  return useMutation({ mutationFn: login, retry: 0 })
}

/** 회원가입. 자동으로 다시 보내지 않는다 (AGENTS.md CRITICAL). 화면에서는 useSignupForm을 쓴다. */
export function useSignupMutation() {
  return useMutation({ mutationFn: signup, retry: 0 })
}

/**
 * 중복 검사. 안내용이라 실패해도 다시 묻지 않는다: 가입할 때 서버가 다시 확인한다.
 * @param {'email' | 'nickname' | 'phone'} field
 * @param value 보낼 값 (ref나 getter)
 * @param enabled 검사할지 (ref나 getter). 규칙에 맞는 값만 검사한다
 */
export function useAvailabilityQuery(field, value, enabled) {
  return useQuery({
    queryKey: ['auth', 'availability', field, computed(() => toValue(value))],
    queryFn: ({ signal }) => checkAvailability(field, toValue(value), { signal }),
    enabled: computed(() => toValue(enabled)),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

function useMe(name, queryFn, options) {
  const store = useAuthStore()
  return useQuery({
    queryKey: ['auth', name, computed(() => store.session)],
    queryFn,
    enabled: computed(() => store.isLoggedIn),
    // HTTP 계층에서 갱신해도 남은 401은 다시 시도하지 않는다.
    retry: (failureCount, error) => error.status !== 401 && failureCount < ME_RETRY_COUNT,
    ...options,
  })
}

/** 내 정보. 로그인했을 때만 부른다. 로그인이 바뀌면 키가 바뀌어 이전 사람의 정보를 보여 주지 않는다. */
export function useMeQuery() {
  return useMe('me', ({ signal }) => getMe({ signal }))
}

/**
 * 로그인이 만료되면(401) 로그아웃 상태로만 바꾸는 내 정보. 로그인 없이도 보는 화면에서 쓴다.
 * 로그인이 필요한 화면이었으면 installAuth가 로그인 화면으로 보낸다.
 * 화면을 켜 둔 채 가만히 있으면 만료를 알 길이 없어서, 토큰의 만료 시각이 지나면 한 번 더 부른다.
 * 키가 useMeQuery와 다르다: 같으면 두 조회가 요청 하나로 합쳐져서, useMeQuery의 401 처리가 사라진다.
 */
export function useQuietMeQuery() {
  const store = useAuthStore()

  async function getMeQuietly({ signal }) {
    const { session } = store
    try {
      return await getMe({ signal, handleUnauthorized: false })
    } catch (error) {
      // 기다리는 사이에 다시 로그인했으면 이전 토큰의 401이다. 새 로그인을 지우지 않는다.
      if (error.status === 401 && !signal.aborted && session === store.session) store.expire()
      throw error
    }
  }

  return useMe('me-quiet', getMeQuietly, {
    refetchInterval: () => expiryCheckDelay(store.accessToken, serverNow()),
    refetchIntervalInBackground: true, // 다른 탭을 보다가 돌아왔을 때 이미 바뀌어 있게 한다
  })
}
