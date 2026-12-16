<script setup>
// 구매 버튼 (DESIGN.md "구매 버튼"). 오픈이고 요청 중이 아닐 때만 누를 수 있다.
import { computed } from 'vue'
import { EVENT_PHASE } from '@/features/event'
import Button from '@/shared/ui/Button.vue'
import { purchaseButtonLabel } from '../model/order.model'

const props = defineProps({
  phase: { type: String, required: true, validator: (value) => Object.values(EVENT_PHASE).includes(value) },
  openAt: { type: Number, required: true }, // 오픈 시각 (epoch ms)
  price: { type: Number, required: true }, // 원 단위, 서버 값 그대로
  loading: { type: Boolean, default: false },
})
const emit = defineEmits(['submit'])

const label = computed(() => purchaseButtonLabel(props))
</script>

<template>
  <Button :disabled="phase !== EVENT_PHASE.OPEN" :loading="loading" @click="emit('submit')">{{ label }}</Button>
</template>
