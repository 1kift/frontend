// 전체 채팅방: 연결, 최근 내역과 실시간 메시지, 보내기. 로그인하지 않으면 읽기만 한다 (ADR-021)
import { computed, onScopeDispose, ref, shallowRef, toValue, watch } from 'vue'
import { getAccessToken, useAuth, useQuietMeQuery } from '@/features/auth'
import { getRetryDelay } from '@/shared/lib/retry'
import { connectChat } from '../api/chat.api'
import { useChatHistoryQuery } from '../api/chat.queries'
import { applyChatEvent, chatSendErrorMessage, isLoginError, isRejected } from '../model/chat.model'

let nextConnectionId = 0

/** @param {{ enabled: Ref<boolean> | (() => boolean) }} options 채팅이 화면에 보이는지. 보일 때만 연결한다 */
export function useChatRoom({ enabled }) {
  const { isLoggedIn, loginExpired, session } = useAuth()
  const me = useQuietMeQuery() // 로그인이 만료됐으면(401) isLoggedIn과 loginExpired를 바꾼다
  const messages = shallowRef([])
  const draft = ref('')
  const connected = ref(false)
  const sendError = shallowRef(null)
  const connectionId = ref(null)
  const history = useChatHistoryQuery(connectionId)

  let connection = null
  let reconnectTimer = null
  let failures = 0
  let pending = null // 내역을 불러오는 동안 온 것. 다 불러왔으면 null
  let lastSent = null

  function connect() {
    connection = connectChat({
      token: getAccessToken(),
      onOpen() {
        failures = 0
        pending = []
        connected.value = true
        connectionId.value = ++nextConnectionId
      },
      onEvent(event) {
        pending?.push(event)
        messages.value = applyChatEvent(messages.value, event)
      },
      async onError(error) {
        if (isRejected(error) && lastSent && !draft.value) draft.value = lastSent
        lastSent = null
        if (isLoginError(error) && isLoggedIn.value) await me.refetch()
        if (isLoggedIn.value) sendError.value = error // 만료됐으면 오류 대신 로그인을 안내한다
      },
      onClose() {
        // 로그인이 만료돼서 연결하지 못했을 수 있다. 채팅 서버는 알려 주지 않아서 내 정보로 확인한다.
        if (!connected.value && isLoggedIn.value) me.refetch()
        connection = null
        connected.value = false
        reconnectTimer = setTimeout(connect, getRetryDelay(failures++))
      },
    })
  }

  function disconnect() {
    clearTimeout(reconnectTimer)
    connection?.close()
    connection = null
    connected.value = false
    connectionId.value = null
    failures = 0
  }

  /** 로그인 상태가 바뀌었을 때. 기다리지 않고 바로 다시 연결한다. */
  function reconnect() {
    if (!toValue(enabled)) return
    disconnect()
    connect()
  }

  watch(
    () => toValue(enabled),
    (visible) => (visible ? connect() : disconnect()),
    { immediate: true },
  )
  // 같은 로그인에서 토큰만 교체됐으면 연결은 갱신하고 작성 중인 글은 보존한다.
  watch([getAccessToken, session], ([, current], [, previous]) => {
    sendError.value = null
    if (current !== previous) draft.value = ''
    lastSent = null
    // 이미 연결된 채로 만료됐으면 읽는 데 문제가 없어서 그대로 둔다.
    if (!(loginExpired.value && connected.value)) reconnect()
  })
  onScopeDispose(disconnect)

  // 끊긴 사이에 숨긴 메시지가 남지 않도록 다시 연결하면 목록을 내역으로 바꾸고, 그동안 온 것을 차례로 반영한다.
  watch([history.data, history.isError], ([recent, failed]) => {
    if (!pending || (!recent && !failed)) return
    if (recent) messages.value = pending.reduce(applyChatEvent, recent)
    pending = null
  })

  function send(content) {
    if (!connected.value || loginMessage.value || !connection.send(content)) return
    sendError.value = null
    lastSent = content
    draft.value = ''
  }

  const connecting = computed(() => !connected.value || (history.isLoading.value && !messages.value.length))
  const loginMessage = computed(() => {
    if (isLoggedIn.value) return null
    return loginExpired.value
      ? '로그인이 만료됐어요. 다시 로그인하면 채팅할 수 있어요.'
      : '로그인하면 채팅할 수 있어요.'
  })
  const errorMessage = computed(() => {
    if (sendError.value) return chatSendErrorMessage(sendError.value)
    return history.isError.value ? '이전 채팅을 불러오지 못했어요. 새로 온 채팅부터 볼 수 있어요.' : null
  })

  return { messages, draft, send, connecting, loginMessage, errorMessage }
}
