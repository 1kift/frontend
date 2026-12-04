<script setup>
// 남은 결제 시간 (DESIGN.md "결제 남은 시간" 캡슐). role="timer"라서 화면 낭독기가 매초 읽지 않는다.
import { computed } from 'vue'
import { formatRemaining } from '@/shared/lib/format'
import { getRemainingMs } from '../model/order.model'

const props = defineProps({
  expiresAt: { type: Number, default: null }, // 결제 마감 시각(epoch ms). 모르면 null
  now: { type: Number, required: true }, // 서버 기준 현재 시각
})

const remainingMs = computed(() => getRemainingMs(props.expiresAt, props.now))
</script>

<template>
  <p
    class="inline-flex items-center gap-space-sm rounded-full bg-surface-container-high px-space-md py-space-sm font-label-badge text-label-badge"
    :class="remainingMs === 0 ? 'text-error' : 'text-on-surface'"
  >
    <span
      aria-hidden="true"
      class="size-2 shrink-0 rounded-full"
      :class="remainingMs === 0 ? 'bg-error' : 'animate-pulse bg-secondary-container'"
    ></span>
    <template v-if="remainingMs === null">1분 안에 결제하지 않으면 주문이 취소돼요.</template>
    <template v-else-if="remainingMs === 0">결제 시간이 지났어요.</template>
    <template v-else>
      남은 결제 시간 <span role="timer" class="text-secondary-container tabular-nums">{{ formatRemaining(remainingMs) }}</span>
    </template>
  </p>
</template>
