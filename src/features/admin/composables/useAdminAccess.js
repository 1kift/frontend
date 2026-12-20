// 관리자인지 확인한다 (ADR-020). 화면의 안내와 요청을 시작할 때만 쓴다: 권한은 서버가 판단한다 (FORBIDDEN).
import { computed } from 'vue'
import { useAuth, useMeQuery } from '@/features/auth'

const ADMIN_ROLE = 'ADMIN' // 내 정보(GET /api/v1/users/me)의 role

export function useAdminAccess() {
  const { isLoggedIn } = useAuth()
  const me = useMeQuery()

  const isAdmin = computed(() => isLoggedIn.value && me.data.value?.role === ADMIN_ROLE)
  const loading = computed(() => me.isFetching.value && !me.data.value)
  const errorMessage = computed(() =>
    me.isError.value && !me.data.value && !loading.value ? '관리자인지 확인하지 못했어요. 다시 시도해 주세요.' : null,
  )

  return { isAdmin, loading, errorMessage, retry: () => me.refetch() }
}
