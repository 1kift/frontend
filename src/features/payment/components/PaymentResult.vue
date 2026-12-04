<script setup>
// 결제 결과 (PortOne 결제창 결과). 서버 확인 API가 없어서 "결제 완료"라고 하지 않는다 (docs/PRD.md 문제 5).
// 문구는 단계마다 코드로 정한다: PortOne이 주소에 붙인 message는 쓰지 않는다.
// 다음 행동 링크(내 상품, 이벤트로 돌아가기)는 페이지가 actions 슬롯으로 넣는다.
import { computed } from 'vue'
import { PAYMENT_RESULT_PHASE as P } from '../model/payment.model'

const props = defineProps({
  phase: { type: String, required: true, validator: (value) => Object.values(P).includes(value) },
})

const COPY = Object.freeze({
  [P.REQUESTED]: { title: '결제 요청이 끝났어요', body: '결제가 확인되면 내 상품에서 볼 수 있어요.' },
  [P.FAILED]: { title: '결제가 완료되지 않았어요', body: '이벤트에서 다시 주문해 주세요.' },
  [P.NOT_FOUND]: { title: '결제 정보를 찾을 수 없어요', body: '이벤트에서 다시 주문해 주세요.' },
})
const copy = computed(() => COPY[props.phase])
</script>

<template>
  <section class="flex flex-col items-start gap-space-lg rounded-md bg-surface-container p-space-lg md:p-space-xl">
    <div class="flex flex-col gap-space-sm">
      <h2 class="font-headline-md text-headline-md text-on-surface">{{ copy.title }}</h2>
      <p class="font-body-md text-body-md text-on-surface-variant">{{ copy.body }}</p>
    </div>

    <div v-if="$slots.actions" class="flex w-full flex-col gap-space-md sm:flex-row">
      <slot name="actions" />
    </div>
  </section>
</template>
