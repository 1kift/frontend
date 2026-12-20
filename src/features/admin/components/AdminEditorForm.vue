<script setup>
// 등록·수정 폼의 틀 (DESIGN.md "등록·수정 폼"). 상품과 이벤트가 입력 칸만 기본 슬롯에 넣는다. 값은 useAdminEditor()에서 받는다.
// 여닫을 때의 포커스와 불러오는 중, 불러오기 실패는 AdminPanel이 맡는다.
import { nextTick, useTemplateRef, watch } from 'vue'
import Button from '@/shared/ui/Button.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'
import AdminPanel from './AdminPanel.vue'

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

const formElement = useTemplateRef('formElement')

async function focusFirstError() {
  await nextTick()
  formElement.value?.querySelector('[aria-invalid="true"]')?.focus()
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
  <AdminPanel
    :title="title"
    :ready="ready"
    :error-message="loadErrorMessage"
    :disabled="loading"
    @close="emit('close')"
    @retry="emit('retry')"
  >
    <form ref="formElement" class="flex flex-col gap-space-lg" novalidate @submit.prevent="submit">
      <slot />
      <ErrorNotice v-if="errorMessage" :error-message="errorMessage" />
      <Button type="submit" :loading="loading" :loading-text="loadingText">{{ submitText }}</Button>
    </form>
  </AdminPanel>
</template>
