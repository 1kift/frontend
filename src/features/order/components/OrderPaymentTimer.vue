<script setup>
// 남은 결제 시간. role="timer"라서 화면 낭독기가 매초 읽지 않는다.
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
  <p v-if="remainingMs === null">1분 안에 결제하지 않으면 주문이 취소돼요.</p>
  <p v-else-if="remainingMs === 0">결제 시간이 지났어요.</p>
  <p v-else>
    남은 결제 시간 <span role="timer">{{ formatRemaining(remainingMs) }}</span>
  </p>
</template>
