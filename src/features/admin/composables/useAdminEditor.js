// 등록·수정 폼 하나의 화면 상태 (DESIGN.md "등록·수정 폼": 한 번에 하나만 연다). 상품과 이벤트가 함께 쓴다.
import { computed, reactive, ref, watch } from 'vue'

export const EDITOR_MODE = Object.freeze({ CREATE: 'create', EDIT: 'edit' })

/**
 * @param options
 *   useItemQuery(id)            수정할 것을 다시 조회하는 vue-query 훅. id가 null이면 부르지 않아야 한다
 *   emptyValues(), toValues(item), toRequest(values)   입력 칸의 글자 ↔ 보낼 값
 *   validate(request), toFieldErrors(error)            → { 필드: 문구 }
 *   toErrorMessage(error)       칸에 붙일 수 없는 저장 실패 → 문구
 *   toLoadErrorMessage(error)   수정할 것을 불러오지 못함 → 문구
 *   create(request), update(id, request)  → Promise
 *   onSaved(mode, request)
 * @returns reactive { mode: EDITOR_MODE 값 | null(닫힘), id, ready, loading, loadErrorMessage,
 *   values, fieldErrors, submitting, errorMessage, openCreate(), openEdit(id), close(), retryLoad(), submit() }
 */
export function useAdminEditor(options) {
  const { emptyValues, toValues, toRequest, validate, toFieldErrors, toErrorMessage, create, update, onSaved } = options

  const mode = ref(null)
  const id = ref(null)
  const ready = ref(false) // 폼에 값을 채웠는가
  const values = ref(emptyValues())
  const submitted = ref(false)
  const submitting = ref(false)
  const errorMessage = ref(null)
  const rejected = ref({ values: emptyValues(), errors: {} }) // 서버가 거절한 값과 이유

  const item = options.useItemQuery(id)

  function fill(next) {
    values.value = next
    submitted.value = false
    errorMessage.value = null
    rejected.value = { values: next, errors: {} }
    ready.value = true
  }

  function open(nextMode, nextId) {
    mode.value = nextMode
    id.value = nextId
    ready.value = false
  }

  function openCreate() {
    if (submitting.value || mode.value === EDITOR_MODE.CREATE) return
    open(EDITOR_MODE.CREATE, null)
    fill(emptyValues())
  }

  function openEdit(nextId) {
    if (submitting.value || id.value === nextId) return
    open(EDITOR_MODE.EDIT, nextId)
  }

  function close() {
    if (!submitting.value) open(null, null)
  }

  // 처음 불러온 값만 채운다. 고치는 중에 다시 불러온 값으로 입력한 글자를 덮어쓰지 않는다.
  // 같은 것을 상세에서 보고 있었으면 예전 값(data)이 먼저 온다. 조회가 끝날 때까지 기다리고, 실패하면 쓰지 않는다.
  watch([id, item.data, item.isFetching, item.error], ([currentId, data, isFetching, error]) => {
    if (currentId !== null && data && !isFetching && !error && !ready.value) fill(toValues(data))
  })

  const fieldErrors = computed(() => {
    const fromServer = Object.entries(rejected.value.errors).filter(
      ([field]) => values.value[field] === rejected.value.values[field],
    )
    const fromRules = submitted.value ? validate(toRequest(values.value)) : {}
    return { ...Object.fromEntries(fromServer), ...fromRules }
  })

  async function submit() {
    if (submitting.value || !ready.value || mode.value === null) return
    submitted.value = true
    errorMessage.value = null
    const request = toRequest(values.value)
    if (Object.keys(validate(request)).length > 0) return

    const savedMode = mode.value
    const sent = values.value
    submitting.value = true
    try {
      await (savedMode === EDITOR_MODE.CREATE ? create(request) : update(id.value, request))
      open(null, null)
      onSaved(savedMode, request)
    } catch (error) {
      const errors = toFieldErrors(error)
      rejected.value = { values: sent, errors }
      if (Object.keys(errors).length === 0) errorMessage.value = toErrorMessage(error)
    } finally {
      submitting.value = false
    }
  }

  return reactive({
    mode: computed(() => mode.value),
    id: computed(() => id.value),
    ready: computed(() => ready.value),
    loading: computed(() => !ready.value && item.isFetching.value),
    loadErrorMessage: computed(() =>
      !ready.value && !item.isFetching.value && item.error.value
        ? options.toLoadErrorMessage(item.error.value)
        : null,
    ),
    values,
    fieldErrors,
    submitting: computed(() => submitting.value),
    errorMessage: computed(() => errorMessage.value),
    openCreate,
    openEdit,
    close,
    retryLoad: () => item.refetch(),
    submit,
  })
}
