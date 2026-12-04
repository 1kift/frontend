<script setup>
// 개발 모드 전용: 구매 버튼으로 주문을 만들고 체크아웃까지 가 보는 화면. 주소 /dev/order, 배포 빌드에는 없다 (ADR-015).
// 이벤트 상세 페이지(event 파트)가 구매 버튼을 놓으면 이 페이지는 지운다. 조합: order
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { OrderPurchaseButton, PURCHASE_PHASE, toCheckoutQuery, useOrderPurchase } from '@/features/order'
import { serverNow } from '@/shared/lib/server-time'

const router = useRouter()
const { purchase, purchasing, errorMessage } = useOrderPurchase()

const eventId = ref('')
const inputMessage = ref(null)
const phase = ref(PURCHASE_PHASE.OPEN)
const phaseOptions = [
  { value: PURCHASE_PHASE.SCHEDULED, label: '예정' },
  { value: PURCHASE_PHASE.OPEN, label: '오픈' },
  { value: PURCHASE_PHASE.SOLD_OUT, label: '품절' },
  { value: PURCHASE_PHASE.CLOSED, label: '마감' },
]
// 버튼 문구 미리보기용 값. 주문 요청에는 보내지 않는다 (금액과 오픈 시각은 이벤트 API의 값을 쓴다).
const PREVIEW_PRICE = 1000
const previewOpenAt = serverNow() + 10 * 60_000

const inputClass =
  'h-12 w-full rounded bg-surface-container-low px-space-md font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant'

async function submit() {
  const id = eventId.value.trim()
  inputMessage.value = id ? null : '이벤트 ID를 넣어 주세요.'
  if (!id) return
  const order = await purchase(id)
  if (order) {
    router.push({ name: 'checkout', params: { orderNo: order.orderNo }, query: toCheckoutQuery(order.expiresAt) })
  }
}
</script>

<template>
  <main class="mx-auto w-full max-w-page px-margin py-space-lg md:px-margin-desktop md:py-space-xl">
    <h1 class="font-headline-md text-headline-md text-on-surface">구매 버튼 확인 (개발용)</h1>
    <p class="mt-space-sm font-body-md text-body-md text-on-surface-variant">
      이벤트 상세 화면이 생기기 전까지 여기서 주문을 만들고 결제 화면으로 가 볼 수 있어요.
    </p>

    <div class="mt-space-lg grid gap-space-lg lg:grid-cols-12 lg:items-start">
      <form
        class="flex flex-col gap-space-lg rounded-md bg-surface-container p-space-lg md:p-space-xl lg:col-span-7"
        novalidate
        @submit.prevent="submit"
      >
        <div class="flex flex-col gap-space-sm">
          <label for="dev-event-id" class="font-label-badge text-label-badge text-on-surface">이벤트 ID (UUID)</label>
          <input
            id="dev-event-id"
            v-model="eventId"
            :class="inputClass"
            type="text"
            autocomplete="off"
            spellcheck="false"
            placeholder="예: 7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b"
            :aria-invalid="inputMessage ? 'true' : undefined"
            :aria-describedby="inputMessage ? 'dev-event-id-error' : undefined"
          />
          <p v-if="inputMessage" id="dev-event-id-error" class="font-body-sm text-body-sm text-on-error-container">
            {{ inputMessage }}
          </p>
        </div>

        <div class="flex flex-col gap-space-sm">
          <label for="dev-phase" class="font-label-badge text-label-badge text-on-surface">버튼 단계 미리보기</label>
          <select id="dev-phase" v-model="phase" :class="inputClass">
            <option v-for="option in phaseOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </div>

        <OrderPurchaseButton
          :phase="phase"
          :open-at="previewOpenAt"
          :price="PREVIEW_PRICE"
          :loading="purchasing"
          @submit="submit"
        />
        <p
          v-if="errorMessage"
          role="alert"
          class="rounded bg-error-container p-space-md font-body-md text-body-md text-on-error-container"
        >
          {{ errorMessage }}
        </p>
      </form>

      <section
        aria-label="사용법"
        class="flex flex-col gap-space-md rounded-md bg-surface-container p-space-lg font-body-md text-body-md text-on-surface-variant md:p-space-xl lg:col-span-5"
      >
        <h2 class="font-label-badge text-label-badge text-on-surface">사용법</h2>
        <p>
          가짜 응답(<code>VITE_API_MOCKING=true</code>)에서는 아무 값이나 넣어도 주문이 만들어져요. 404, 409, 마감 시각
          없음은 <code>src/mocks/handlers/order.js</code>의 <code>MOCK_ORDER_EVENT_ID</code> 값으로 확인해요.
        </p>
        <p>
          실제 백엔드에서는 README의 "실제 백엔드로 확인하기"대로 토큰을 넣고, 지금 열려 있는 이벤트의 ID를 넣어요.
        </p>
      </section>
    </div>
  </main>
</template>
