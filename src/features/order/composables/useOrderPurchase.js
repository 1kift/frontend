import { ref } from 'vue'
import { serverNow } from '@/shared/lib/server-time'
import { useCreateOrderMutation } from '../api/order.queries'
import { createOrderErrorMessage, resolveExpiresAt } from '../model/order.model'

/**
 * 구매 버튼의 주문 만들기. 체크아웃으로 이동하는 것은 페이지가 한다 (router를 쓰지 않는다).
 * - 요청 중이면 다시 보내지 않는다 (AGENTS.md CRITICAL).
 * - 성공한 뒤에도 잠긴 채로 둔다: 페이지가 이동하기 전에 다시 눌러 두 번째 주문이 생기지 않게.
 * - 실패하면 문구를 두고 풀어 준다. 자동으로 다시 보내지 않는다.
 */
export function useOrderPurchase() {
  const mutation = useCreateOrderMutation()
  const purchasing = ref(false)
  const errorMessage = ref(null)
  const outOfStock = ref(false) // 마지막 실패가 남은 수량이 없어서인가

  function clearError() {
    errorMessage.value = null
    outOfStock.value = false
  }

  /**
   * @param {{ eventId: string }} event 이벤트 API가 주는 UUID
   * @returns {Promise<{ orderNo: string, expiresAt: number } | null>} 실패하거나 이미 요청했으면 null
   */
  async function purchase({ eventId }) {
    if (purchasing.value) return null
    purchasing.value = true
    clearError()
    const requestedAt = serverNow()
    try {
      const order = await mutation.mutateAsync({ eventId })
      return { orderNo: order.orderNo, expiresAt: resolveExpiresAt({ serverExpiresAt: order.expiresAt, requestedAt }) }
    } catch (error) {
      errorMessage.value = createOrderErrorMessage(error)
      outOfStock.value = error?.code === 'OUT_OF_STOCK'
      purchasing.value = false
      return null
    }
  }

  return { purchase, purchasing, errorMessage, outOfStock, clearError }
}
