import { computed, onScopeDispose, ref, toValue, watch } from 'vue'
import { useAuth } from '@/features/auth'
import {
  CHECKOUT_PHASE,
  getCheckoutPhase,
  ORDER_STATUS,
  orderCheckoutErrorMessage,
  useOrderCheckoutQuery,
} from '@/features/order'
import { serverNow, useServerNow } from '@/shared/lib/server-time'
import { usePaymentCompletionQuery, usePreparedPaymentQuery } from '../api/payment.queries'
import { PAYMENT_STATUS, paymentCompletionErrorMessage, preparePaymentErrorMessage } from '../model/payment.model'
import { usePaymentWindow } from './usePaymentWindow'

// 다시 확인하는 동안 vue-query에 남아 있는 이전 응답으로 다음 요청을 보내면 안 된다.
function confirmedData(query) {
  return computed(() => query.isSuccess.value && query.fetchStatus.value === 'idle' ? query.data.value : null)
}

/** 주문 조회 → 이전 결제가 있으면 확인 → 결제 준비. 각 단계의 확인이 끝나야 다음 요청을 보낸다. */
export function useCheckoutPayment(orderNo) {
  const { session, isLoggedIn } = useAuth()
  const now = useServerNow()
  const paymentWindow = usePaymentWindow()
  const leaving = ref(false)
  const paying = computed(() => paymentWindow.opening.value || leaving.value)

  const checkout = useOrderCheckoutQuery(orderNo)
  const order = confirmedData(checkout)
  const expiresAt = computed(() => order.value?.expiresAt ?? null)
  const payable = computed(() =>
    isLoggedIn.value && order.value?.orderNo === toValue(orderNo) &&
    order.value?.status === ORDER_STATUS.AWAITING_PAYMENT && order.value.payable,
  )
  const pendingId = computed(() => payable.value ? order.value.pendingPaymentId : null)
  const completion = usePaymentCompletionQuery(pendingId)
  const previous = confirmedData(completion)
  // 남은 시간이 1초 단위 갱신 사이에 끝나도 마감 시각에 바로 버튼을 숨긴다.
  function refreshTime() {
    now.value = serverNow()
  }
  watch(expiresAt, (deadline, _, onCleanup) => {
    refreshTime()
    if (deadline === null || deadline <= now.value) return
    const timer = setTimeout(refreshTime, deadline - now.value)
    onCleanup(() => clearTimeout(timer))
  }, { immediate: true, flush: 'sync' })
  // 탭이 멈춘 동안 결제 확인이 끝났다면 다음 요청 전에 시각을 갱신한다.
  watch(previous, refreshTime, { flush: 'sync' })
  const mismatch = computed(() => previous.value && (
    previous.value.orderNo !== toValue(orderNo) || previous.value.paymentId !== pendingId.value
  ))

  const stoppedMessage = computed(() => {
    if (!order.value) return null
    const status = mismatch.value ? null : previous.value?.status
    if (order.value.status === ORDER_STATUS.PAID || status === PAYMENT_STATUS.PAID) return '이미 결제한 주문이에요.'
    if (order.value.status === ORDER_STATUS.REFUNDED || status === PAYMENT_STATUS.CANCELLED) return '환불된 주문이에요.'
    const phase = getCheckoutPhase({ expiresAt: expiresAt.value, now: now.value, paying: paying.value })
    if (order.value.status === ORDER_STATUS.EXPIRED || phase === CHECKOUT_PHASE.EXPIRED) return '결제 시간이 지났어요.'
    return payable.value ? null : '이 주문은 결제할 수 없어요.'
  })

  const prepareFor = computed(() => {
    if (!payable.value || stoppedMessage.value || mismatch.value) return null
    if (pendingId.value && ![PAYMENT_STATUS.READY, PAYMENT_STATUS.FAILED].includes(previous.value?.status)) return null
    return order.value.orderNo
  })
  const preparation = usePreparedPaymentQuery(prepareFor)
  const prepared = confirmedData(preparation)

  const errorMessage = computed(() => {
    if (checkout.error.value) return orderCheckoutErrorMessage(checkout.error.value)
    if (completion.error.value || mismatch.value) return paymentCompletionErrorMessage(completion.error.value)
    if (preparation.error.value) return preparePaymentErrorMessage(preparation.error.value)
    return paymentWindow.errorMessage.value
  })
  const canRetry = computed(() =>
    isLoggedIn.value && ![401, 404].includes(checkout.error.value?.status) &&
    ![401, 404, 409].includes(preparation.error.value?.status),
  )

  function retry() {
    if (!canRetry.value || !errorMessage.value || checkout.isFetching.value) return
    checkout.refetch()
    paymentWindow.errorMessage.value = null
  }

  // 결제창이 열려 있는 동안 로그아웃하거나 다른 주문으로 이동하면 늦게 도착한 응답은 버린다.
  let attempt = 0
  watch([session, () => toValue(orderNo)], () => {
    attempt++
    paymentWindow.errorMessage.value = null
    leaving.value = false
  }, { flush: 'sync' })
  onScopeDispose(() => { attempt++ })

  async function pay(redirectUrl) {
    refreshTime()
    if (!prepareFor.value || !prepared.value || errorMessage.value || paying.value) return null
    const current = attempt
    const result = await paymentWindow.open(prepared.value, { redirectUrl })
    if (current !== attempt) {
      paymentWindow.errorMessage.value = null
      return null
    }
    if (!result?.ok) return null
    leaving.value = true
    return result.paymentId
  }

  return { now, expiresAt, prepared, paying, stoppedMessage, errorMessage, canRetry, retry, pay }
}
