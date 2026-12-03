<script setup>
// 주문창(체크아웃): 주문 내용, 남은 결제 시간, 결제하기. 조합: order, payment
// 주소: /checkout/:orderNo?expiresAt=<결제 마감 epoch ms> (docs/ARCHITECTURE.md 7절)
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  CHECKOUT_PHASE,
  getCheckoutPhase,
  OrderPaymentTimer,
  OrderSummary,
  parseExpiresAt,
} from '@/features/order'
import {
  PaymentPayButton,
  preparePaymentErrorMessage,
  usePaymentWindow,
  usePreparedPaymentQuery,
} from '@/features/payment'
import { useServerNow } from '@/shared/lib/server-time'

const route = useRoute()
const router = useRouter()

const orderNo = computed(() => String(route.params.orderNo))
const expiresAt = computed(() => parseExpiresAt(route.query.expiresAt))
const now = useServerNow()

const prepared = usePreparedPaymentQuery(orderNo)
const paymentWindow = usePaymentWindow()

const phase = computed(() =>
  getCheckoutPhase({ expiresAt: expiresAt.value, now: now.value, paying: paymentWindow.opening.value }),
)
const loadErrorMessage = computed(() =>
  prepared.error.value ? preparePaymentErrorMessage(prepared.error.value) : null,
)
// 만료·없는 주문(409, 404)은 다시 불러도 같으므로 이벤트로 돌려보낸다.
const canRetryLoad = computed(() => ![404, 409].includes(prepared.error.value?.status))

async function pay() {
  if (phase.value !== CHECKOUT_PHASE.READY || !prepared.data.value) return
  const redirectUrl = new URL(router.resolve({ name: 'payment-result' }).href, window.location.origin).href
  const result = await paymentWindow.open(prepared.data.value, { redirectUrl })
  if (result?.ok) {
    router.push({ name: 'payment-result', query: { paymentId: result.paymentId } })
  }
}
</script>

<template>
  <main>
    <h1>결제</h1>

    <p v-if="prepared.isPending.value">주문 정보를 불러오는 중이에요.</p>

    <div v-else-if="loadErrorMessage" role="alert">
      <p>{{ loadErrorMessage }}</p>
      <button v-if="canRetryLoad" type="button" @click="prepared.refetch()">다시 시도</button>
      <RouterLink v-else :to="{ name: 'event-list' }">이벤트로 돌아가기</RouterLink>
    </div>

    <template v-else-if="prepared.data.value">
      <OrderSummary :order-name="prepared.data.value.orderName" :total-amount="prepared.data.value.totalAmount" />
      <OrderPaymentTimer :expires-at="expiresAt" :now="now" />

      <template v-if="phase === CHECKOUT_PHASE.EXPIRED">
        <p>이벤트에서 다시 주문해 주세요.</p>
        <RouterLink :to="{ name: 'event-list' }">이벤트로 돌아가기</RouterLink>
      </template>
      <template v-else>
        <PaymentPayButton
          :total-amount="prepared.data.value.totalAmount"
          :loading="phase === CHECKOUT_PHASE.PAYING"
          @submit="pay"
        />
        <p v-if="paymentWindow.errorMessage.value" role="alert">{{ paymentWindow.errorMessage.value }}</p>
      </template>
    </template>
  </main>
</template>
