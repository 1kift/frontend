<script setup>
// 오류 안내 (DESIGN.md alert-error). 문구는 "무슨 일이 있었는지 + 다음에 할 일"이고, 다음 행동은 바로 아래에 둔다.
// 오류가 있을 때만 그린다: <ErrorNotice v-if="errorMessage" :error-message="errorMessage" />
import Button from './Button.vue'

defineProps({
  errorMessage: { type: String, required: true },
  retryLabel: { type: String, default: null }, // 다시 시도 버튼 문구 (예: '다시 시도'). 없으면 버튼이 없다
})
const emit = defineEmits(['retry'])
</script>

<template>
  <div class="flex w-full flex-col items-start gap-space-md">
    <p
      role="alert"
      class="w-full rounded bg-error-container p-space-md font-body-md text-body-md text-on-error-container"
    >
      {{ errorMessage }}
    </p>
    <Button v-if="retryLabel" variant="secondary" @click="emit('retry')">{{ retryLabel }}</Button>
    <!-- 다시 시도할 수 없을 때의 다른 행동 (예: 이벤트로 돌아가기 링크) -->
    <slot name="actions" />
  </div>
</template>
