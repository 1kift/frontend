<script setup>
// 주문창(체크아웃): 주문 내용, 남은 결제 시간, 결제하기. 조합: order, payment
// 주소: /checkout/:orderNo?expiresAt=<결제 마감 epoch ms> (docs/ARCHITECTURE.md 7절)
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  CHECKOUT_PHASE,
  getCheckoutPhase,
  OrderPaymentTimer,
  OrderSummary,
  parseExpiresAt,
  useOrderCheckoutQuery,
} from '@/features/order'
import {
  PaymentPayButton,
  PaymentSummary,
  preparePaymentErrorMessage,
  usePaymentWindow,
  usePreparedPaymentQuery,
} from '@/features/payment'
import { useServerNow } from '@/shared/lib/server-time'

const route = useRoute()
const router = useRouter()

const orderNo = computed(() => String(route.params.orderNo))
const now = useServerNow()

const checkout = useOrderCheckoutQuery(orderNo)
// 마감 시각은 서버가 준 값을 쓴다. 아직 못 받았거나 실패하면 주소의 값, 그것도 없으면 null(모름)이다 (ADR-013).
const expiresAt = computed(() => checkout.data.value?.expiresAt ?? parseExpiresAt(route.query.expiresAt))
// 확인 중에는 "1분 안에" 안내가 잠깐 보였다 바뀌지 않게, 마감 시각을 알 때만 보여 준다.
const showTimer = computed(() => expiresAt.value !== null || !checkout.isPending.value)

const prepared = usePreparedPaymentQuery(orderNo)
const paymentWindow = usePaymentWindow()
// 결제창에서 돌아온 뒤 결과 화면으로 넘어가기 전까지 결제 버튼을 잠근다.
const leaving = ref(false)

const phase = computed(() =>
  getCheckoutPhase({
    expiresAt: expiresAt.value,
    now: now.value,
    paying: paymentWindow.opening.value || leaving.value,
  }),
)
const loadErrorMessage = computed(() =>
  prepared.error.value ? preparePaymentErrorMessage(prepared.error.value) : null,
)
// 만료·없는 주문(409, 404)은 다시 불러도 같으므로 이벤트로 돌려보낸다.
const canRetryLoad = computed(() => ![404, 409].includes(prepared.error.value?.status))

// 다시 시도, 이벤트로 돌아가기 같은 보조 행동 (DESIGN.md button-secondary). shared/ui가 생기면 옮긴다.
const secondaryAction =
  'inline-flex h-12 items-center justify-center rounded bg-surface-container-high px-space-lg font-label-badge text-label-badge text-on-surface transition hover:bg-surface-container-highest'

async function pay() {
  if (phase.value !== CHECKOUT_PHASE.READY || !prepared.data.value) return
  const redirectUrl = new URL(router.resolve({ name: 'payment-result' }).href, window.location.origin).href
  const result = await paymentWindow.open(prepared.data.value, { redirectUrl })
  if (result) {
    // PG 오류도 결과 화면에서 한 번만 확인한다. SDK 오류 코드는 주소에 넣지 않는다.
    leaving.value = true
    router.replace({
      name: 'payment-result',
      query: { paymentId: result.paymentId },
      state: { paymentWindow: result },
    })
  }
}
</script>

<template>
  <main class="mx-auto w-full max-w-page px-margin py-space-lg md:px-margin-desktop md:py-space-xl">
    <h1 class="sr-only">결제</h1>

    <div
      class="flex flex-wrap items-center justify-between gap-space-md rounded-md bg-surface-container px-space-lg py-space-md"
    >
      <ol aria-label="진행 단계" class="flex items-center gap-space-sm font-label-badge text-label-badge text-on-surface-variant">
        <li class="flex items-center gap-space-sm">이벤트 <span aria-hidden="true">›</span></li>
        <li class="flex items-center gap-space-sm">
          <span aria-current="step" class="rounded-full bg-primary-container px-space-md py-space-xs text-on-primary-container">결제</span>
          <span aria-hidden="true">›</span>
        </li>
        <li>완료</li>
      </ol>
      <OrderPaymentTimer v-if="prepared.data.value && showTimer" :expires-at="expiresAt" :now="now" />
    </div>

    <div
      v-if="prepared.isPending.value"
      aria-busy="true"
      class="mt-space-lg rounded-md bg-surface-container p-space-lg md:p-space-xl"
    >
      <p class="font-body-md text-body-md text-on-surface-variant">주문 정보를 불러오는 중이에요.</p>
    </div>

    <div
      v-else-if="loadErrorMessage"
      class="mt-space-lg flex flex-col items-start gap-space-md rounded-md bg-surface-container p-space-lg md:p-space-xl"
    >
      <p role="alert" class="w-full rounded bg-error-container p-space-md font-body-md text-body-md text-on-error-container">
        {{ loadErrorMessage }}
      </p>
      <button v-if="canRetryLoad" type="button" :class="secondaryAction" @click="prepared.refetch()">다시 시도</button>
      <RouterLink v-else :to="{ name: 'event-list' }" :class="secondaryAction">이벤트로 돌아가기</RouterLink>
    </div>

    <div v-else-if="prepared.data.value" class="mt-space-lg grid gap-space-lg lg:grid-cols-12 lg:items-start">
      <OrderSummary
        class="lg:col-span-7"
        :order-name="prepared.data.value.orderName"
        :total-amount="prepared.data.value.totalAmount"
      />

      <section
        aria-label="결제하기"
        class="flex flex-col gap-space-lg rounded-md bg-surface-container p-space-lg md:p-space-xl lg:col-span-5"
      >
        <PaymentSummary :total-amount="prepared.data.value.totalAmount" :pay-method="prepared.data.value.payMethod" />

        <template v-if="phase === CHECKOUT_PHASE.EXPIRED">
          <p class="rounded bg-surface-container-high p-space-md font-body-md text-body-md text-on-surface">
            이벤트에서 다시 주문해 주세요.
          </p>
          <RouterLink :to="{ name: 'event-list' }" :class="[secondaryAction, 'w-full']">이벤트로 돌아가기</RouterLink>
        </template>
        <template v-else>
          <PaymentPayButton
            :total-amount="prepared.data.value.totalAmount"
            :loading="phase === CHECKOUT_PHASE.PAYING"
            @submit="pay"
          />
          <p
            v-if="paymentWindow.errorMessage.value"
            role="alert"
            class="rounded bg-error-container p-space-md font-body-md text-body-md text-on-error-container"
          >
            {{ paymentWindow.errorMessage.value }}
          </p>
        </template>

        <p class="text-center font-body-sm text-body-sm text-on-surface-variant">결제는 PortOne 결제창에서 진행돼요.</p>
      </section>
    </div>
  </main>
</template>
