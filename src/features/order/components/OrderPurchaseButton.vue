<script setup>
// 구매 버튼 (DESIGN.md "구매 버튼", button-primary). shared/ui Button이 생기면 그것으로 바꾼다 (docs/FOUNDATION.md 6).
// 오픈이고 요청 중이 아닐 때만 누를 수 있다. 요청 중에는 모양은 그대로 두고 누를 수만 없게 한다.
import { computed } from 'vue'
import { PURCHASE_PHASE, purchaseButtonLabel } from '../model/order.model'

const props = defineProps({
  phase: { type: String, required: true, validator: (value) => Object.values(PURCHASE_PHASE).includes(value) },
  openAt: { type: Number, required: true }, // 오픈 시각 (epoch ms)
  price: { type: Number, required: true }, // 원 단위, 서버 값 그대로
  loading: { type: Boolean, default: false },
})
const emit = defineEmits(['submit'])

const open = computed(() => props.phase === PURCHASE_PHASE.OPEN)
const label = computed(() => purchaseButtonLabel(props))
</script>

<template>
  <button
    type="button"
    class="flex h-14 w-full items-center justify-center gap-space-sm rounded-md transition"
    :class="
      open || loading
        ? 'bg-primary-container text-on-primary-container shadow-glow-primary hover:shadow-glow-primary-strong active:scale-97 aria-busy:cursor-progress aria-busy:hover:shadow-glow-primary'
        : 'cursor-not-allowed bg-surface-container-highest text-on-surface-variant'
    "
    :disabled="!open || loading"
    :aria-busy="loading"
    @click="emit('submit')"
  >
    <span
      v-if="loading"
      aria-hidden="true"
      class="size-5 animate-spin rounded-full border-2 border-on-primary-container border-t-transparent"
    ></span>
    <span class="font-label-numeric text-label-numeric">{{ label }}</span>
  </button>
</template>
