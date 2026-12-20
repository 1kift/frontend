import { computed, ref, watch } from 'vue'
import { useAuth, useQuietMeQuery } from '@/features/auth'
import { useEvidenceQuery, useSanctionsQuery } from '../api/chat.queries'

let nextSession = 0

export function useChatSanctions() {
  const { isLoggedIn } = useAuth()
  // 홈의 채팅은 로그인이 만료돼도 읽을 수 있어야 해서 로그인 화면으로 보내지 않는다. 관리자 화면은 useAdminAccess가 보낸다.
  const me = useQuietMeQuery()
  const session = ref(++nextSession)
  const selected = ref(null)
  const denied = ref(false)
  const adminAccount = computed(() =>
    isLoggedIn.value && me.isSuccess.value && me.data.value?.role === 'ADMIN' ? me.data.value.email : null,
  )
  const isAdmin = computed(() => Boolean(adminAccount.value) && !denied.value)
  const list = useSanctionsQuery(session, isAdmin)
  const evidence = useEvidenceQuery(session, selected)
  const loading = computed(() => me.isLoading.value || (isAdmin.value && list.isFetching.value))
  const hasNext = computed(() => isAdmin.value && list.hasNextPage.value)

  watch(adminAccount, () => {
    selected.value = null
    session.value = ++nextSession
    denied.value = false
  }, { flush: 'sync' })
  watch([list.error, evidence.error], (errors) => {
    if (errors.some(error => [401, 403].includes(error?.status))) {
      denied.value = true
      selected.value = null
    }
  }, { flush: 'sync' })

  const sanctionedUsers = computed(() => {
    if (!isAdmin.value || !list.data.value || list.isError.value) return []
    return list.data.value.pages.flatMap(page => page.items).map(user => {
      if (user.id !== selected.value?.id) return user
      return {
        ...user,
        loading: evidence.isFetching.value,
        content: evidence.data.value,
        errorMessage: evidence.isError.value ? '원문을 불러오지 못했어요. 다시 시도해 주세요.' : null,
      }
    })
  })

  function select(id) {
    selected.value = sanctionedUsers.value.find(user => user.id === id) ?? null
  }

  function loadMore() {
    if (hasNext.value && !loading.value) list.fetchNextPage()
  }

  function retry() {
    selected.value = null
    if (isAdmin.value) list.refetch()
    else if (isLoggedIn.value) me.refetch()
  }

  const errorMessage = computed(() => {
    if (denied.value || me.isError.value) {
      return '계정 권한을 확인할 수 없어요. 다시 로그인해 주세요.'
    }
    return isAdmin.value && list.isError.value ? '제재 목록을 불러오지 못했어요. 다시 시도해 주세요.' : null
  })

  return { isAdmin, sanctionedUsers, select, loading, errorMessage, retry, hasNext, loadMore }
}
