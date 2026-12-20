// 채팅 관리 화면: 최근 채팅의 숨김·경고·정지, 제재 목록과 원문, 제재 해제 (ADR-020)
// 새 채팅이 저절로 들어오지는 않는다. 누르려던 줄이 밀리지 않게 새로고침을 눌렀을 때만 다시 불러온다.
import { computed, reactive, ref, watch } from 'vue'
import { useChatSanctions } from '@/features/chat'
import {
  useAdminChatListQuery,
  useBanChatMutation,
  useHideChatMutation,
  useRevokeSanctionMutation,
  useWarnChatMutation,
} from '../api/admin.queries'
import {
  adminLoadErrorMessage,
  chatErrorMessage,
  SANCTION_NOT_APPLIED,
  SANCTION_TYPE,
  SANCTION_TYPE_LABEL,
  sanctionErrorMessage,
  sanctionNotice,
} from '../model/admin.model'
import { useAdminConfirm } from './useAdminConfirm'

/** @param {{ enabled: Ref<boolean> }} options 관리자인지 (useAdminAccess의 isAdmin) */
export function useAdminChats({ enabled }) {
  const notice = ref(null) // 방금 끝난 일. 다음 행동을 시작하면 지운다

  // ── 최근 채팅. 서버는 오래된 순으로 주고, 화면은 방금 쓴 채팅부터 보여 준다.
  const chatsQuery = useAdminChatListQuery({ enabled })
  const chats = reactive({
    items: computed(() => chatsQuery.data.value?.toReversed() ?? null),
    loading: computed(() => chatsQuery.isLoading.value),
    errorMessage: computed(() => (chatsQuery.error.value ? adminLoadErrorMessage(chatsQuery.error.value) : null)),
    retry: () => chatsQuery.refetch(),
  })

  // ── 제재 목록과 원문. chat 파트의 것이고, 관리자인지도 스스로 확인한다.
  const source = useChatSanctions()
  const hasSanctions = computed(() => source.sanctionedUsers.value.length > 0)
  const sanctions = reactive({
    // source는 아직 불러오지 않았을 때도 빈 배열을 준다. 그때 "제재 중인 회원이 없어요"라고 하지 않는다.
    items: computed(() => {
      if (!hasSanctions.value && (source.loading.value || source.errorMessage.value)) return null
      // 원문을 연 줄에만 loading, content, errorMessage가 있다.
      return source.sanctionedUsers.value.map((user) => ({ ...user, opened: user.loading !== undefined }))
    }),
    loading: computed(() => source.loading.value && !hasSanctions.value),
    errorMessage: source.errorMessage,
    hasNext: source.hasNext,
    loadingMore: computed(() => source.loading.value && hasSanctions.value),
    loadMore: source.loadMore,
    retry: source.retry,
    toggleEvidence: ({ id, opened }) => source.select(opened ? null : id),
  })
  // 제재 목록은 admin의 변경이 스스로 다시 불러오지 못한다. 실패해도 반영됐을 수 있어서 항상 다시 부른다.
  const thenRefetchSanctions = (promise) => promise.finally(() => source.retry())

  const refreshing = computed(() => chatsQuery.isFetching.value || source.loading.value)

  function refresh() {
    notice.value = null
    chats.retry()
    sanctions.retry()
  }

  // ── 숨김
  const hideMutation = useHideChatMutation()
  const hide = useAdminConfirm({
    run: ({ chatId }) => hideMutation.mutateAsync(chatId),
    toErrorMessage: chatErrorMessage,
    onDone: ({ nickname }) => {
      notice.value = `${nickname} 님의 채팅을 숨겼어요.`
    },
  })

  function askHide(chat) {
    notice.value = null
    hide.ask(chat)
  }

  // ── 경고, 정지
  const reason = ref('')
  const reasonErrorMessage = ref(null)
  watch(reason, () => {
    reasonErrorMessage.value = null
  })

  const warnMutation = useWarnChatMutation()
  const banMutation = useBanChatMutation()
  const sanction = useAdminConfirm({
    run: async ({ chatId, type }) => {
      const mutation = type === SANCTION_TYPE.BAN ? banMutation : warnMutation
      const result = await thenRefetchSanctions(mutation.mutateAsync({ chatId, reason: reason.value }))
      if (!result.active) throw Object.assign(new Error(SANCTION_NOT_APPLIED), { code: SANCTION_NOT_APPLIED })
      return result
    },
    toErrorMessage: chatErrorMessage,
    onDone: ({ nickname, type }, result) => {
      notice.value = sanctionNotice(nickname, type, result.type)
    },
  })

  /** type: SANCTION_TYPE 값 */
  function askSanction({ chatId, nickname }, type) {
    notice.value = null
    reason.value = ''
    reasonErrorMessage.value = null
    sanction.ask({ chatId, nickname, type })
  }

  async function submitSanction() {
    if (reason.value) await sanction.submit()
    else reasonErrorMessage.value = '이유를 골라 주세요.'
  }

  // ── 제재 해제
  const revokeMutation = useRevokeSanctionMutation()
  const revoke = useAdminConfirm({
    run: ({ id }) => thenRefetchSanctions(revokeMutation.mutateAsync(id)),
    toErrorMessage: sanctionErrorMessage,
    onDone: ({ nickname, type }) => {
      notice.value = `${nickname} 님의 ${SANCTION_TYPE_LABEL[type]}를 해제했어요.`
    },
  })

  function askRevoke(target) {
    notice.value = null
    revoke.ask(target)
  }

  return {
    chats,
    sanctions,
    refresh,
    refreshing,
    hide,
    askHide,
    sanction,
    askSanction,
    submitSanction,
    reason,
    reasonErrorMessage,
    revoke,
    askRevoke,
    notice,
  }
}
