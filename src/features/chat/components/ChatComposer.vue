<script setup>
import { computed, useId, useTemplateRef } from 'vue'
import Button from '@/shared/ui/Button.vue'

const maxLength = 255

const props = defineProps({
  modelValue: { type: String, required: true },
  disabled: { type: Boolean, default: false }, // 보내기만 막는다. 연결을 기다리는 동안에도 글은 쓸 수 있다
})
const emit = defineEmits(['update:modelValue', 'submit'])

const input = useTemplateRef('input')
const inputId = useId()
const countId = useId()
const draft = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})
const content = computed(() => draft.value.trim())
const sendable = computed(() => !props.disabled && Boolean(content.value) && draft.value.length <= maxLength)

function submit() {
  if (!sendable.value) return
  emit('submit', content.value)
  input.value.focus()
}
</script>

<template>
  <form class="border-t border-outline-variant px-space-md pt-space-md pb-space-sm" @submit.prevent="submit">
    <div class="flex gap-space-sm">
      <label :for="inputId" class="sr-only">채팅 메시지 입력</label>
      <input
        :id="inputId"
        ref="input"
        v-model="draft"
        type="text"
        :maxlength="maxLength"
        :aria-describedby="countId"
        autocomplete="off"
        placeholder="메시지를 입력해 주세요"
        class="min-w-0 flex-1 rounded-full bg-surface-container-lowest px-space-md py-space-sm font-body-md text-body-md placeholder:text-on-surface-variant"
      />
      <Button
        variant="secondary"
        type="submit"
        :disabled="!sendable"
        class="shrink-0"
      >
        보내기
      </Button>
    </div>
    <p :id="countId" class="mt-space-xs text-right font-body-sm text-body-sm tabular-nums text-on-surface-variant">
      {{ draft.length }} / {{ maxLength }}자
    </p>
  </form>
</template>
