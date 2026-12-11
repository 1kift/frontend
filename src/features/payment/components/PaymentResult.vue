<script setup>
// 결제 결과 (서버 확인 결과). 문구는 단계마다 코드로 정한다: PortOne이 주소에 붙인 message는 쓰지 않는다.
// 다음 행동 링크(내 상품, 다시 결제하기, 이벤트로 돌아가기)는 페이지가 actions 슬롯으로 넣는다.
import { computed } from 'vue'
import { PAYMENT_RESULT_PHASE as P } from '../model/payment.model'

const props = defineProps({
  phase: { type: String, required: true, validator: (value) => Object.values(P).includes(value) },
  orderNo: { type: String, default: null }, // 완료일 때 보여 줄 주문 번호
  errorMessage: { type: String, default: null }, // 확인하지 못했을 때의 안내
})
const emit = defineEmits(['retry'])

const COPY = Object.freeze({
  [P.CONFIRMING]: { title: '결제를 확인하고 있어요', body: '잠시만 기다려 주세요. 이 화면을 닫지 마세요.' },
  [P.PAID]: { title: '결제가 완료됐어요', body: '산 상품은 내 상품에서 볼 수 있어요.' },
  [P.RETRYABLE]: { title: '결제가 완료되지 않았어요', body: '결제 시간 안에 다시 결제할 수 있어요.' },
  [P.REFUNDED]: { title: '결제가 취소됐어요', body: '결제한 금액은 자동으로 환불돼요. 이벤트에서 다시 주문해 주세요.' },
  [P.NOT_FOUND]: { title: '결제 정보를 찾을 수 없어요', body: '이벤트에서 다시 주문해 주세요.' },
  [P.UNKNOWN]: { title: '결제를 확인하지 못했어요', body: null },
})
const copy = computed(() => COPY[props.phase])
</script>

<template>
  <section
    aria-live="polite"
    :aria-busy="phase === P.CONFIRMING"
    class="flex flex-col items-start gap-space-lg rounded-md bg-surface-container p-space-lg md:p-space-xl"
  >
    <span
      v-if="phase === P.CONFIRMING"
      aria-hidden="true"
      class="size-8 animate-spin rounded-full border-2 border-secondary-container border-t-transparent"
    ></span>

    <div class="flex flex-col gap-space-sm">
      <h2 class="font-headline-md text-headline-md text-on-surface">{{ copy.title }}</h2>
      <p v-if="copy.body" class="font-body-md text-body-md text-on-surface-variant">{{ copy.body }}</p>
    </div>

    <dl
      v-if="phase === P.PAID && orderNo"
      class="flex w-full flex-wrap items-center justify-between gap-space-sm rounded-md bg-surface-container-low p-space-md"
    >
      <dt class="font-body-md text-body-md text-on-surface-variant">주문 번호</dt>
      <dd class="break-all font-label-badge text-label-badge text-on-surface">{{ orderNo }}</dd>
    </dl>

    <template v-if="phase === P.UNKNOWN">
      <p
        v-if="errorMessage"
        role="alert"
        class="w-full rounded bg-error-container p-space-md font-body-md text-body-md text-on-error-container"
      >
        {{ errorMessage }}
      </p>
      <button
        type="button"
        class="inline-flex h-12 items-center justify-center rounded bg-surface-container-high px-space-lg font-label-badge text-label-badge text-on-surface transition hover:bg-surface-container-highest"
        @click="emit('retry')"
      >
        다시 확인
      </button>
    </template>

    <div v-if="$slots.actions" class="flex w-full flex-col gap-space-md sm:flex-row">
      <slot name="actions" />
    </div>
  </section>
</template>
