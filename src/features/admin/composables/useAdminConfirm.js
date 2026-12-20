// 확인 창을 거쳐 실행하는 행동 하나 (삭제, 숨김, 제재 해제). shared/ui/Dialog의 props와 emits에 그대로 잇는다.
import { reactive, readonly, ref, shallowRef } from 'vue'

/**
 * @param {{ run: (target) => Promise, toErrorMessage: (error) => string, onDone?: (target, result) => void }} options
 *   onDone의 result는 run이 돌려준 값
 * @returns reactive { open, target, loading, errorMessage, ask(target), close(), submit() }
 */
export function useAdminConfirm({ run, toErrorMessage, onDone = () => {} }) {
  const open = ref(false)
  const target = shallowRef(null)
  const loading = ref(false)
  const errorMessage = ref(null)

  function ask(next) {
    if (loading.value) return
    target.value = next
    errorMessage.value = null
    open.value = true
  }

  function close() {
    if (!loading.value) open.value = false
  }

  async function submit() {
    if (loading.value || !open.value) return
    const current = target.value
    loading.value = true
    errorMessage.value = null
    try {
      const result = await run(current)
      open.value = false
      onDone(current, result)
    } catch (error) {
      errorMessage.value = toErrorMessage(error)
    } finally {
      loading.value = false
    }
  }

  return reactive({
    open: readonly(open),
    target,
    loading: readonly(loading),
    errorMessage: readonly(errorMessage),
    ask,
    close,
    submit,
  })
}
