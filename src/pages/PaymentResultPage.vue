<script setup>
// 결제 결과: PortOne 결제창에서 돌아오면 서버에 결제를 확인하고, 결과와 다음 행동을 보여 준다. 조합: order, payment
// 주소: /payments/result?paymentId=… (PC는 체크아웃이, 모바일은 PortOne이 이동시킨다. docs/ARCHITECTURE.md 7절)
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { toCheckoutQuery } from '@/features/order'
import { PAYMENT_RESULT_PHASE, PaymentResult, usePaymentResult } from '@/features/payment'

const route = useRoute()
const { phase, errorMessage, order, retry } = usePaymentResult(() => route.query)

// 다시 결제하기: 같은 주문의 체크아웃으로 돌아간다. 같은 paymentId로 다시 결제할 수 있다.
const retryLocation = computed(() => {
  if (!order.value) return null
  const { orderNo, expiresAt } = order.value
  return { name: 'checkout', params: { orderNo }, query: expiresAt === null ? {} : toCheckoutQuery(expiresAt) }
})

// 가장 중요한 행동 하나 (DESIGN.md button-primary)와 보조 행동 (button-secondary). shared/ui가 생기면 옮긴다.
const primaryAction =
  'flex h-14 w-full items-center justify-center rounded-md bg-primary-container font-label-badge text-label-badge text-on-primary-container shadow-glow-primary transition hover:shadow-glow-primary-strong active:scale-97 sm:flex-1'
const secondaryAction =
  'flex h-14 w-full items-center justify-center rounded bg-surface-container-high px-space-lg font-label-badge text-label-badge text-on-surface transition hover:bg-surface-container-highest sm:flex-1'
</script>

<template>
  <main class="mx-auto w-full max-w-page px-margin py-space-lg md:px-margin-desktop md:py-space-xl">
    <h1 class="sr-only">결제 결과</h1>
    <div class="grid lg:grid-cols-12">
      <PaymentResult
        class="lg:col-span-6 lg:col-start-4"
        :phase="phase"
        :order-no="order?.orderNo ?? null"
        :error-message="errorMessage"
        @retry="retry"
      >
        <template v-if="phase === PAYMENT_RESULT_PHASE.PAID" #actions>
          <RouterLink :to="{ name: 'my-products' }" :class="primaryAction">내 상품 보기</RouterLink>
          <RouterLink :to="{ name: 'event-list' }" :class="secondaryAction">이벤트로 돌아가기</RouterLink>
        </template>
        <template v-else-if="phase === PAYMENT_RESULT_PHASE.RETRYABLE && retryLocation" #actions>
          <RouterLink :to="retryLocation" :class="primaryAction">다시 결제하기</RouterLink>
          <RouterLink :to="{ name: 'event-list' }" :class="secondaryAction">이벤트로 돌아가기</RouterLink>
        </template>
        <template
          v-else-if="phase === PAYMENT_RESULT_PHASE.EXPIRED || phase === PAYMENT_RESULT_PHASE.NOT_FOUND"
          #actions
        >
          <RouterLink :to="{ name: 'event-list' }" :class="secondaryAction">이벤트로 돌아가기</RouterLink>
        </template>
      </PaymentResult>
    </div>
  </main>
</template>
