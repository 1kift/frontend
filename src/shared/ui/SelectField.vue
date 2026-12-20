<script setup>
// 여러 개 중 하나를 고르는 입력 (DESIGN.md "등록·수정 폼"). 모양과 문구 연결은 TextField와 같다.
// name, required 같은 나머지 속성은 <select>에 붙는다. "전체"나 "골라 주세요"는 value가 빈 문자열인 선택지로 넣는다.
import { computed, useAttrs, useId } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  modelValue: { type: String, required: true },
  label: { type: String, required: true },
  options: { type: Array, required: true }, // { value: string, label: string }[]
  hint: { type: String, default: null }, // 오류가 없을 때 보여 주는 도움말
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['update:modelValue'])

const attrs = useAttrs()
const id = useId()
const messageId = `${id}-message`
const message = computed(() => props.errorMessage ?? props.hint)
const describedBy = computed(
  () => [attrs['aria-describedby'], message.value && messageId].filter(Boolean).join(' ') || undefined,
)
</script>

<template>
  <div class="flex flex-col gap-space-sm">
    <label :for="id" class="font-body-md text-body-md text-on-surface-variant">{{ label }}</label>
    <select
      v-bind="$attrs"
      :id="id"
      :value="modelValue"
      class="h-12 w-full rounded border bg-surface-container-low px-space-md font-body-lg text-body-lg text-on-surface"
      :class="errorMessage ? 'border-error' : 'border-outline'"
      :aria-invalid="errorMessage ? 'true' : undefined"
      :aria-describedby="describedBy"
      @change="emit('update:modelValue', $event.target.value)"
    >
      <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
    <p
      v-if="message"
      :id="messageId"
      class="font-body-sm text-body-sm"
      :class="errorMessage ? 'text-error' : 'text-on-surface-variant'"
    >
      {{ message }}
    </p>
  </div>
</template>
