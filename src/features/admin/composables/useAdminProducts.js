// 상품 관리 화면: 검색, 목록, 등록, 수정, 삭제, 복구 (ADR-020)
import { computed, ref } from 'vue'
import {
  useAdminProductListQuery,
  useAdminProductQuery,
  useCreateProductMutation,
  useDeleteProductMutation,
  useRestoreProductMutation,
  useUpdateProductMutation,
} from '../api/admin.queries'
import {
  emptyProductForm,
  emptyProductSearch,
  productErrorMessage,
  productFieldErrors,
  productLoadErrorMessage,
  toProductFilters,
  toProductForm,
  toProductRequest,
  validateProduct,
} from '../model/admin.model'
import { useAdminConfirm } from './useAdminConfirm'
import { EDITOR_MODE, useAdminEditor } from './useAdminEditor'
import { useAdminList } from './useAdminList'

/** @param {{ enabled: Ref<boolean> }} options 관리자인지 (useAdminAccess의 isAdmin) */
export function useAdminProducts({ enabled }) {
  const notice = ref(null) // 방금 끝난 일. 다음 행동을 시작하면 지운다
  const restoringCode = ref(null)
  const restoreErrorMessage = ref(null)

  function clearNotice() {
    notice.value = null
    restoreErrorMessage.value = null
  }

  // ── 검색과 목록
  const search = ref(emptyProductSearch())
  const applied = ref(toProductFilters(search.value))
  const list = useAdminList(useAdminProductListQuery(applied, { enabled }))
  const emptyMessage = computed(() => (applied.value.keyword ? '찾는 상품이 없어요.' : '아직 등록한 상품이 없어요.'))

  function submitSearch() {
    applied.value = toProductFilters(search.value)
  }

  // ── 등록·수정
  const createMutation = useCreateProductMutation()
  const updateMutation = useUpdateProductMutation()
  const editor = useAdminEditor({
    useItemQuery: useAdminProductQuery,
    emptyValues: emptyProductForm,
    toValues: toProductForm,
    toRequest: toProductRequest,
    validate: validateProduct,
    toFieldErrors: productFieldErrors,
    toErrorMessage: productErrorMessage,
    toLoadErrorMessage: productLoadErrorMessage,
    create: (request) => createMutation.mutateAsync(request),
    update: (code, request) => updateMutation.mutateAsync({ ...request, code }),
    onSaved: (mode, { name }) => {
      notice.value = `${name} 상품을 ${mode === EDITOR_MODE.CREATE ? '등록' : '수정'}했어요.`
    },
  })

  function openCreate() {
    clearNotice()
    editor.openCreate()
  }

  function openEdit({ code }) {
    clearNotice()
    editor.openEdit(code)
  }

  // ── 삭제 (확인 창을 거친다)
  const deleteMutation = useDeleteProductMutation()
  const remove = useAdminConfirm({
    run: ({ code }) => deleteMutation.mutateAsync(code),
    toErrorMessage: productErrorMessage,
    onDone: ({ code, name }) => {
      if (editor.id === code) editor.close()
      notice.value = `${name} 상품을 삭제했어요.`
    },
  })

  function askRemove(product) {
    clearNotice()
    remove.ask(product)
  }

  // ── 복구
  const restoreMutation = useRestoreProductMutation()

  async function restore({ code, name }) {
    if (restoringCode.value !== null) return
    clearNotice()
    restoringCode.value = code
    try {
      await restoreMutation.mutateAsync(code)
      notice.value = `${name} 상품을 복구했어요.`
    } catch (error) {
      restoreErrorMessage.value = productErrorMessage(error)
    } finally {
      restoringCode.value = null
    }
  }

  return {
    search,
    submitSearch,
    list,
    emptyMessage,
    editor,
    openCreate,
    openEdit,
    remove,
    askRemove,
    restore,
    restoringCode,
    restoreErrorMessage,
    notice,
  }
}
