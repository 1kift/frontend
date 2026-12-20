<script setup>
// 등록·수정 폼의 틀 (DESIGN.md "등록·수정 폼"). 상품과 이벤트가 입력 칸만 기본 슬롯에 넣는다. 값은 useAdminEditor()에서 받는다.
// 다른 줄의 수정으로 바꿀 때 포커스가 다시 옮겨지도록, 쓰는 쪽에서 :key를 준다.
import { nextTick, onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from 'vue'
import Button from '@/shared/ui/Button.vue'
import Card from '@/shared/ui/Card.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'

const props = defineProps({
  title: { type: String, required: true },
  submitText: { type: String, required: true },
  loadingText: { type: String, required: true }, // 저장하는 중 문구
  ready: { type: Boolean, required: true }, // 입력 칸에 값을 채웠는가. 수정은 지금 값을 불러온 뒤에 true
  loadErrorMessage: { type: String, default: null }, // 지금 값을 불러오지 못한 이유
  loading: { type: Boolean, default: false }, // 저장하는 중
  errorMessage: { type: String, default: null }, // 저장하지 못한 이유
})
const emit = defineEmits(['submit', 'close', 'retry'])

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

async function focusFirstError() {
  await nextTick()
  root.value?.querySelector('[aria-invalid="true"]')?.focus()
}

function submit() {
  if (props.loading) return
  emit('submit')
  focusFirstError() // 보내기 전에 막힌 경우
}

// 서버가 거절한 경우
watch(
  () => props.loading,
  (loading) => {
    if (!loading) focusFirstError()
  },
)
</script>

<template>
  <div ref="root">
    <Card as="section" :aria-labelledby="titleId" class="flex flex-col gap-space-lg">
      <div class="flex items-center justify-between gap-space-md">
        <h2 :id="titleId" ref="heading" tabindex="-1" class="font-headline-md text-headline-md">{{ title }}</h2>
        <Button variant="secondary" :disabled="loading" @click="emit('close')">닫기</Button>
      </div>

      <form v-if="ready" class="flex flex-col gap-space-lg" novalidate @submit.prevent="submit">
        <slot />
        <ErrorNotice v-if="errorMessage" :error-message="errorMessage" />
        <Button type="submit" :loading="loading" :loading-text="loadingText">{{ submitText }}</Button>
      </form>
      <ErrorNotice
        v-else-if="loadErrorMessage"
        :error-message="loadErrorMessage"
        retry-label="다시 시도"
        @retry="emit('retry')"
      />
      <p v-else role="status" class="font-body-md text-body-md text-on-surface-variant">지금 값을 불러오는 중이에요.</p>
    </Card>
  </div>
</template>
