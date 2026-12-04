<script setup>
// 최종 결제 금액 (결제 수단, 총 결제 금액). 값은 결제 준비 응답(POST /payments) 그대로다.
import { computed } from 'vue'
import { formatKrw } from '@/shared/lib/format'
import { payMethodLabel } from '../model/payment.model'

const props = defineProps({
  totalAmount: { type: Number, required: true },
  payMethod: { type: String, required: true },
})

const methodLabel = computed(() => payMethodLabel(props.payMethod))
</script>

<template>
  <div class="flex flex-col gap-space-md">
    <h2 class="font-headline-md text-headline-md text-on-surface">최종 결제 금액</h2>
    <dl class="flex flex-col gap-space-sm rounded-md bg-surface-container-low p-space-md">
      <div v-if="methodLabel" class="flex items-center justify-between gap-space-md px-space-sm py-space-xs">
        <dt class="font-body-md text-body-md text-on-surface-variant">결제 수단</dt>
        <dd class="font-label-badge text-label-badge text-on-surface">{{ methodLabel }}</dd>
      </div>
      <div class="flex items-center justify-between gap-space-md rounded bg-surface-container-high px-space-md py-space-sm">
        <dt class="font-label-badge text-label-badge text-on-surface">총 결제 금액</dt>
        <dd class="font-label-numeric text-label-numeric text-secondary-container">{{ formatKrw(totalAmount) }}</dd>
      </div>
    </dl>
  </div>
</template>
