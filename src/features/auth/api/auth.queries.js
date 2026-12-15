import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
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

/** 내 정보. 로그인했을 때만 부른다. 로그인이 바뀌면 키가 바뀌어 이전 사람의 정보를 보여 주지 않는다. */
export function useMeQuery() {
  const store = useAuthStore()
  return useQuery({
    queryKey: ['auth', 'me', computed(() => store.session)],
    queryFn: ({ signal }) => getMe({ signal }),
    enabled: computed(() => store.isLoggedIn),
    // 401은 다시 불러도 같다 (다시 로그인해야 한다).
    retry: (failureCount, error) => error.status !== 401 && failureCount < ME_RETRY_COUNT,
  })
}
