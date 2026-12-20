// 이벤트 관리 화면: 목록, 상세, 등록, 시작 전 이벤트의 수정과 삭제 (ADR-020)
import { computed, reactive, ref } from 'vue'
import { eventErrorMessage, useEventListQuery } from '@/features/event'
import { formatCount } from '@/shared/lib/format'
import {
  useAdminEventQuery,
  useAdminProductOptionsQuery,
  useCreateEventMutation,
  useDeleteEventMutation,
  useUpdateEventMutation,
} from '../api/admin.queries'
import {
  adminEventErrorMessage,
  adminEventFieldErrors,
  adminEventLoadErrorMessage,
  adminLoadErrorMessage,
  emptyEventForm,
  toEventForm,
  toEventRequest,
  validateEvent,
} from '../model/admin.model'
import { useAdminConfirm } from './useAdminConfirm'
import { EDITOR_MODE, useAdminEditor } from './useAdminEditor'
import { useAdminList } from './useAdminList'

/** @param {{ enabled: Ref<boolean> }} options 관리자인지 (useAdminAccess의 isAdmin) */
export function useAdminEvents({ enabled }) {
  const notice = ref(null) // 방금 끝난 일. 다음 행동을 시작하면 지운다

  // 목록은 event 파트의 것이라 admin의 변경이 스스로 다시 불러오지 못한다. 실패해도 반영됐을 수 있어서 항상 다시 부른다.
  const listQuery = useEventListQuery()
  const list = useAdminList(listQuery, eventErrorMessage)
  const thenRefetchList = (promise) => promise.finally(() => listQuery.refetch())

  // ── 상세. 목록에는 상품 이름과 재고가 없다.
  const detailId = ref(null)
  const detailQuery = useAdminEventQuery(() => (enabled.value ? detailId.value : null))
  const detailEvent = computed(() => {
    const event = detailQuery.data.value
    return event && event.eventId === detailId.value ? event : null
  })
  const detail = reactive({
    id: computed(() => detailId.value),
    event: detailEvent,
    errorMessage: computed(() =>
      !detailEvent.value && !detailQuery.isFetching.value && detailQuery.error.value
        ? adminEventLoadErrorMessage(detailQuery.error.value)
        : null,
    ),
    retry: () => detailQuery.refetch(),
    close: () => {
      detailId.value = null
    },
  })

  // ── 등록·수정
  const createMutation = useCreateEventMutation()
  const updateMutation = useUpdateEventMutation()
  const editor = useAdminEditor({
    useItemQuery: useAdminEventQuery,
    emptyValues: emptyEventForm,
    toValues: toEventForm,
    toRequest: toEventRequest,
    validate: validateEvent,
    toFieldErrors: adminEventFieldErrors,
    toErrorMessage: adminEventErrorMessage,
    toLoadErrorMessage: adminEventLoadErrorMessage,
    create: (request) => thenRefetchList(createMutation.mutateAsync(request)),
    update: (eventId, request) => thenRefetchList(updateMutation.mutateAsync({ ...request, eventId })),
    onSaved: (mode) => {
      notice.value = `이벤트를 ${mode === EDITOR_MODE.CREATE ? '등록' : '수정'}했어요.`
    },
  })

  // 표 위의 카드는 한 번에 하나만 연다 (DESIGN.md "등록·수정 폼"). 저장하는 중에는 바꾸지 않는다.
  function openDetail({ eventId }) {
    if (editor.submitting) return
    notice.value = null
    editor.close()
    detailId.value = eventId
  }

  function openCreate() {
    notice.value = null
    detail.close()
    editor.openCreate()
  }

  function openEdit({ eventId }) {
    notice.value = null
    detail.close()
    editor.openEdit(eventId)
  }

  // ── 폼의 상품 선택지. 폼을 열 때 불러와서 지금 남은 재고를 보여 준다.
  const products = useAdminProductOptionsQuery({ enabled: computed(() => enabled.value && editor.mode !== null) })

  const productOptions = computed(() => {
    const items = products.data.value ?? []
    const options = items.map(({ code, name, stock }) => ({
      value: code,
      label: `${name} (재고 ${formatCount(stock)})`,
    }))
    const current = editor.values.productCode
    if (current && !items.some(({ code }) => code === current)) {
      options.push({ value: current, label: `${current} (삭제한 상품)` })
    }
    return [{ value: '', label: items.length ? '상품을 골라 주세요' : '등록한 상품이 없어요' }, ...options]
  })
  const productsErrorMessage = computed(() =>
    !products.data.value && !products.isFetching.value && products.error.value
      ? adminLoadErrorMessage(products.error.value)
      : null,
  )
  const form = reactive({
    productOptions,
    ready: computed(() => editor.ready && Boolean(products.data.value)),
    loadErrorMessage: computed(() => editor.loadErrorMessage ?? productsErrorMessage.value),
    retryLoad: () => {
      if (editor.loadErrorMessage) editor.retryLoad()
      if (productsErrorMessage.value) products.refetch()
    },
  })

  // ── 삭제 (확인 창을 거친다)
  const deleteMutation = useDeleteEventMutation()
  const remove = useAdminConfirm({
    run: ({ eventId }) => thenRefetchList(deleteMutation.mutateAsync(eventId)),
    toErrorMessage: adminEventErrorMessage,
    onDone: ({ eventId }) => {
      if (detailId.value === eventId) detail.close()
      if (editor.id === eventId) editor.close()
      notice.value = '이벤트를 삭제했어요.'
    },
  })

  function askRemove(event) {
    notice.value = null
    remove.ask(event)
  }

  return { list, detail, openDetail, editor, form, openCreate, openEdit, remove, askRemove, notice }
}
