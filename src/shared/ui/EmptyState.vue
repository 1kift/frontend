<script setup>
// 빈 상태 (DESIGN.md "빈 상태"). 목록을 불러왔는데 보여 줄 것이 없을 때만 그린다. 불러오는 중이거나 오류(ErrorNotice)일 때는 쓰지 않는다.
// <EmptyState v-else-if="list.isSuccess.value" message="아직 주문한 상품이 없어요." />
defineProps({
  message: { type: String, required: true }, // 무엇이 없는지 한 문장
})
</script>

<template>
  <div class="flex w-full flex-col items-start gap-space-md">
    <p class="font-body-md text-body-md text-on-surface-variant">{{ message }}</p>
    <!-- 다음에 할 일이 있을 때만 Button variant="secondary" 하나 (예: 이벤트 보러 가기 링크) -->
    <slot name="actions" />
  </div>
</template>
