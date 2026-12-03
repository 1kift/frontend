<script setup>
// 결제하기 버튼. shared/ui Button이 생기면 그것으로 바꾼다 (docs/FOUNDATION.md 6).
import { formatKrw } from '@/shared/lib/format'

defineProps({
  totalAmount: { type: Number, required: true },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['submit'])
</script>

<template>
  <button
    type="button"
    :disabled="loading || disabled"
    :aria-busy="loading"
    @click="emit('submit')"
  >
    {{ loading ? '결제창을 여는 중이에요' : `${formatKrw(totalAmount)} 결제하기` }}
  </button>
</template>
