<script setup>
// 결제 결과: PortOne 결제창에서 돌아오면 결제창 결과와 다음 행동을 보여 준다. 조합: payment
// 주소: /payments/result?paymentId=…(&code=…) (PC는 체크아웃이, 모바일은 PortOne이 이동시킨다. docs/ARCHITECTURE.md 7절)
// 백엔드에 결제 확인 API가 없어서 서버에 묻지 않는다 (docs/API.md 협의 6).
import { useRoute } from 'vue-router'
import { PAYMENT_RESULT_PHASE, PaymentResult, usePaymentResult } from '@/features/payment'

const route = useRoute()
const { phase } = usePaymentResult(() => route.query)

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
      <PaymentResult class="lg:col-span-6 lg:col-start-4" :phase="phase">
        <template v-if="phase === PAYMENT_RESULT_PHASE.REQUESTED" #actions>
          <RouterLink :to="{ name: 'my-products' }" :class="primaryAction">내 상품 보기</RouterLink>
          <RouterLink :to="{ name: 'event-list' }" :class="secondaryAction">이벤트로 돌아가기</RouterLink>
        </template>
        <template v-else #actions>
          <RouterLink :to="{ name: 'event-list' }" :class="secondaryAction">이벤트로 돌아가기</RouterLink>
        </template>
      </PaymentResult>
    </div>
  </main>
</template>
