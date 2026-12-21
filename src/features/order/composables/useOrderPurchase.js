import { ref } from 'vue'
import { serverNow } from '@/shared/lib/server-time'
import { getOrderCheckout } from '../api/order.api'
import { useCreateOrderMutation } from '../api/order.queries'
import { createOrderErrorMessage, getUnpaidOrderNo, resolveExpiresAt } from '../model/order.model'

/** 이미 있는 주문의 결제 마감 시각. 새로 1분을 주면 안 되므로 서버에 묻고, 실패하면 모르는 채(null)로 결제를 이어 간다. */
async function fetchExpiresAt(orderNo) {
  try {
    return (await getOrderCheckout(orderNo)).expiresAt
  } catch {
    return null
  }
}

/**
 * 구매 버튼의 주문 만들기. 체크아웃으로 이동하는 것은 페이지가 한다 (router를 쓰지 않는다).
 * - 요청 중이면 다시 보내지 않는다 (AGENTS.md CRITICAL).
 * - 성공한 뒤에도 잠긴 채로 둔다: 페이지가 이동하기 전에 다시 눌러 두 번째 주문이 생기지 않게.
 * - 결제를 기다리는 주문이 이미 있으면(ALREADY_ORDERED) 새로 주문한 것처럼 그 주문을 돌려준다. 결제를 이어 가면 된다.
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
   * @returns {Promise<{ orderNo: string, expiresAt: number | null } | null>} 실패하거나 이미 요청했으면 null.
   * expiresAt은 기존 주문의 남은 시간을 확인하지 못했을 때만 null이다.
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
      const unpaidOrderNo = getUnpaidOrderNo(error)
      if (unpaidOrderNo) return { orderNo: unpaidOrderNo, expiresAt: await fetchExpiresAt(unpaidOrderNo) }
      errorMessage.value = createOrderErrorMessage(error)
      outOfStock.value = error?.code === 'OUT_OF_STOCK'
      purchasing.value = false
      return null
    }
  }

  return { purchase, purchasing, errorMessage, outOfStock, clearError }
}
