<script setup>
// 주문 내용 카드 (DESIGN.md "주문 요약 카드"): 상품명과 결제 금액. 금액은 서버가 준 값을 표기만 한다.
import { formatKrw } from '@/shared/lib/format'
import Card from '@/shared/ui/Card.vue'

defineProps({
  orderName: { type: String, required: true },
  totalAmount: { type: Number, required: true },
})
</script>

<template>
  <Card as="section" aria-labelledby="order-summary-title" class="relative overflow-hidden">
    <!-- 카드 모서리의 은은한 보라 빛 (꾸밈) -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-tertiary-container/15 blur-3xl"
    ></div>

    <h2 id="order-summary-title" class="relative font-headline-md text-headline-md text-on-surface">주문 내용</h2>

    <Card as="dl" variant="inset" class="relative mt-space-lg flex flex-col gap-space-lg">
      <div class="flex flex-col gap-space-xs">
        <dt class="font-label-micro text-label-micro text-on-surface-variant">상품</dt>
        <dd class="font-headline-md text-headline-md text-on-surface">{{ orderName }}</dd>
      </div>
      <div class="flex items-end justify-between gap-space-md">
        <dt class="font-label-badge text-label-badge text-on-surface-variant">결제 금액</dt>
        <dd class="font-label-numeric text-label-numeric text-secondary-container">{{ formatKrw(totalAmount) }}</dd>
      </div>
    </Card>
  </Card>
</template>
