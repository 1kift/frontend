<script setup>
// 홈의 "전체 이벤트" 아래에 두는 구매 전 안내. 문구는 고정이다.
import Card from '@/shared/ui/Card.vue'

const NOTICES = [
  '모든 상품을 1,000원에 판매해요.',
  '모바일 대신 웹으로 결제하세요.',
  '1분 안에 결제를 완료하지 않으면 상품을 놓칠 수 있어요.',
  '실수로 주문 창에서 벗어난 경우 내 상품에서 이어서 결제할 수 있어요.',
  '결제 금액은 전액 환불돼요. (사실상 공짜!!)',
]
</script>

<template>
  <!-- 제목과 한 줄 모양은 "전체 이벤트"(EventList)와 맞춘다 -->
  <section aria-labelledby="event-notice-title" class="flex flex-col gap-space-md">
    <h2 id="event-notice-title" class="font-headline-md text-headline-md text-on-surface">필독!</h2>
    <ul class="flex flex-col gap-space-sm">
      <Card v-for="notice in NOTICES" :key="notice" as="li" variant="inset" class="font-body-md text-body-md">
        {{ notice }}
      </Card>
    </ul>
  </section>
</template>
