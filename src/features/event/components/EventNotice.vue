<script setup>
// 홈의 "전체 이벤트" 아래에 두는 구매 전 안내. 문구는 고정이다.
import Card from '@/shared/ui/Card.vue'

const NOTICES = [
  '모든 상품을 1,000원에 판매해요.',
  '모바일 대신 웹으로 결제하세요.',
  '1분 안에 결제를 완료하지 않으면 상품을 놓칠 수 있어요.',
  '결제 금액은 전액 환불돼요. (사실상 공짜!!)',
]
</script>

<template>
  <Card as="section" aria-labelledby="event-notice-title" class="flex flex-col gap-space-md">
    <h2 id="event-notice-title" class="font-headline-md text-headline-md text-on-surface">필독!</h2>
    <ul class="flex list-disc flex-col gap-space-sm pl-space-md font-body-md text-body-md text-on-surface-variant">
      <li v-for="notice in NOTICES" :key="notice">{{ notice }}</li>
    </ul>
  </Card>
</template>
