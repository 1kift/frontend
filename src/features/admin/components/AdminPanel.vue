<script setup>
// 표 위에 여는 카드의 틀 (DESIGN.md "등록·수정 폼": 한 번에 하나만 연다). 등록·수정 폼과 상세가 함께 쓴다.
// 다른 줄의 것으로 바꿀 때 포커스가 다시 옮겨지도록, 쓰는 쪽에서 :key를 준다.
import { onBeforeUnmount, onMounted, useId, useTemplateRef } from 'vue'
import Button from '@/shared/ui/Button.vue'
import Card from '@/shared/ui/Card.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'

defineProps({
  title: { type: String, required: true },
  ready: { type: Boolean, required: true }, // 보여 줄 값을 불러왔는가. 그 전에는 기본 슬롯을 그리지 않는다
  errorMessage: { type: String, default: null }, // 보여 줄 값을 불러오지 못한 이유
  disabled: { type: Boolean, default: false }, // 저장하는 중이라 닫을 수 없음
})
const emit = defineEmits(['close', 'retry'])

const titleId = useId()
const root = useTemplateRef('root')
const heading = useTemplateRef('heading')

const opener = document.activeElement
onMounted(() => heading.value.focus())
onBeforeUnmount(() => {
  const focused = document.activeElement
  // 누를 수 없게 된 버튼의 포커스는 브라우저가 body로 옮긴다.
  const isLost = focused === document.body || root.value.contains(focused)
  if (isLost && opener?.isConnected) opener.focus()
})
</script>

<template>
  <div ref="root">
    <Card as="section" :aria-labelledby="titleId" class="flex flex-col gap-space-lg">
      <div class="flex items-center justify-between gap-space-md">
        <h2 :id="titleId" ref="heading" tabindex="-1" class="font-headline-md text-headline-md">{{ title }}</h2>
        <Button variant="secondary" :disabled="disabled" @click="emit('close')">닫기</Button>
      </div>

      <slot v-if="ready" />
      <ErrorNotice v-else-if="errorMessage" :error-message="errorMessage" retry-label="다시 시도" @retry="emit('retry')" />
      <p v-else role="status" class="font-body-md text-body-md text-on-surface-variant">불러오는 중이에요.</p>
    </Card>
  </div>
</template>
