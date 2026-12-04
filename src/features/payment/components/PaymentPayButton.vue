<script setup>
// 결제하기 버튼 (DESIGN.md button-primary). shared/ui Button이 생기면 그것으로 바꾼다 (docs/FOUNDATION.md 6).
// 요청 중에는 모양은 그대로 두고 누를 수만 없게 한다. disabled일 때만 비활성 모양을 쓴다.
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
    class="flex h-14 w-full items-center justify-center gap-space-sm rounded-md transition"
    :class="
      disabled && !loading
        ? 'cursor-not-allowed bg-surface-container-highest text-on-surface-variant'
        : 'bg-primary-container text-on-primary-container shadow-glow-primary hover:shadow-glow-primary-strong active:scale-97 aria-busy:cursor-progress aria-busy:hover:shadow-glow-primary'
    "
    :disabled="loading || disabled"
    :aria-busy="loading"
    @click="emit('submit')"
  >
    <span
      v-if="loading"
      aria-hidden="true"
      class="size-5 animate-spin rounded-full border-2 border-on-primary-container border-t-transparent"
    ></span>
    <!-- 요청 중 문구는 길어서 작은 글자로 (좁은 화면에서 한 줄 유지) -->
    <span v-if="loading" class="font-body-lg text-body-lg">결제창을 여는 중이에요</span>
    <span v-else class="font-label-numeric text-label-numeric">{{ formatKrw(totalAmount) }} 결제하기</span>
  </button>
</template>
