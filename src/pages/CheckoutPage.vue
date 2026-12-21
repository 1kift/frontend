<script setup>
// 주문창(체크아웃). 마감 시각과 결제 가능 여부는 주문 번호로 조회한다.
import { useRoute, useRouter } from 'vue-router'
import { OrderPaymentTimer, OrderSummary } from '@/features/order'
import { PaymentPayButton, PaymentSummary, useCheckoutPayment } from '@/features/payment'
import Button from '@/shared/ui/Button.vue'
import Card from '@/shared/ui/Card.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'

const route = useRoute()
const router = useRouter()
const { now, expiresAt, prepared, paying, stoppedMessage, errorMessage, canRetry, retry, pay } =
  useCheckoutPayment(() => route.params.orderNo)

async function submit() {
  const redirectUrl = new URL(router.resolve({ name: 'payment-result' }).href, window.location.origin).href
  const result = await pay(redirectUrl)
  if (!result) return
  // 결제창을 닫은 경우(FAILURE_TYPE_PG)도 결과 화면에서 서버에 한 번 확인한다.
  // 오류 코드는 주소에 넣지 않고 history state로만 넘긴다. 뒤로 가기로 이전 결제창에 돌아오지 않게 replace.
  router.replace({ name: 'payment-result', query: { paymentId: result.paymentId }, state: { paymentWindow: result } })
}
</script>

<template>
  <main class="mx-auto w-full max-w-page px-margin py-space-lg md:px-margin-desktop md:py-space-xl">
    <h1 class="sr-only">결제</h1>

    <Card class="flex flex-wrap items-center justify-between gap-space-md">
      <ol aria-label="진행 단계" class="flex items-center gap-space-sm font-label-badge text-label-badge text-on-surface-variant">
        <li class="flex items-center gap-space-sm">이벤트 <span aria-hidden="true">›</span></li>
        <li class="flex items-center gap-space-sm">
          <span aria-current="step" class="rounded-full bg-primary-container px-space-md py-space-xs text-on-primary-container">결제</span>
          <span aria-hidden="true">›</span>
        </li>
        <li>완료</li>
      </ol>
      <OrderPaymentTimer v-if="expiresAt && !stoppedMessage && canRetry" :expires-at="expiresAt" :now="now" />
    </Card>

    <Card v-if="stoppedMessage || errorMessage" class="mt-space-lg flex flex-col items-start gap-space-md">
      <p v-if="stoppedMessage" role="status" class="font-body-md text-body-md">{{ stoppedMessage }}</p>
      <ErrorNotice v-else :error-message="errorMessage" :retry-label="canRetry ? '다시 확인' : null" @retry="retry" />
      <div v-if="stoppedMessage || !canRetry" class="flex flex-wrap gap-space-sm">
        <Button variant="secondary" :to="{ name: 'my-products' }">내 상품 보기</Button>
        <Button variant="secondary" :to="{ name: 'event-list' }">이벤트로 돌아가기</Button>
      </div>
    </Card>

    <Card v-else-if="!prepared" aria-busy="true" class="mt-space-lg">
      <p class="font-body-md text-body-md text-on-surface-variant">주문과 결제 정보를 확인하고 있어요.</p>
    </Card>

    <div v-else class="mt-space-lg grid gap-space-lg lg:grid-cols-12 lg:items-start">
      <OrderSummary class="lg:col-span-7" :order-name="prepared.orderName" :total-amount="prepared.totalAmount" />

      <Card as="section" aria-label="결제하기" class="flex flex-col gap-space-lg lg:col-span-5">
        <PaymentSummary :total-amount="prepared.totalAmount" :pay-method="prepared.payMethod" />
        <PaymentPayButton :total-amount="prepared.totalAmount" :loading="paying" @submit="submit" />
        <p class="text-center font-body-sm text-body-sm text-on-surface-variant">결제는 PortOne 결제창에서 진행돼요.</p>
      </Card>
    </div>
  </main>
</template>
