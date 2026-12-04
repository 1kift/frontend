import { ref } from 'vue'
import { openPaymentWindow } from '../api/payment.api'
import { paymentWindowErrorMessage } from '../model/payment.model'

/** 결제창 열기. 요청 중에는 opening이 true라서 버튼을 다시 누를 수 없게 한다 (AGENTS.md CRITICAL). */
export function usePaymentWindow() {
  const opening = ref(false)
  const errorMessage = ref(null)

  async function open(prepared, { redirectUrl }) {
    if (opening.value) return null
    opening.value = true
    errorMessage.value = null
    try {
      const result = await openPaymentWindow(prepared, { redirectUrl })
      if (!result.ok) errorMessage.value = paymentWindowErrorMessage()
      return result
    } catch {
      errorMessage.value = paymentWindowErrorMessage()
      return null
    } finally {
      opening.value = false
    }
  }

  return { opening, errorMessage, open }
}
