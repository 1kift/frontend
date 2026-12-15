<script setup>
// 한 줄 입력 칸: 이름, 입력, 도움말 또는 오류 문구. 모서리는 DESIGN.md "Kift: 모서리 값"의 입력을 따른다.
// name, autocomplete, required 같은 나머지 속성은 <input>에 붙는다.
import { computed, useAttrs, useId } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  modelValue: { type: String, required: true },
  label: { type: String, required: true },
  type: { type: String, default: 'text' },
  hint: { type: String, default: null }, // 오류가 없을 때 보여 주는 도움말
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['update:modelValue'])

const attrs = useAttrs()
const id = useId()
const messageId = `${id}-message`
const message = computed(() => props.errorMessage ?? props.hint)
// 폼 전체 오류처럼 바깥에서 준 설명과 이 칸의 설명을 함께 읽어 준다.
const describedBy = computed(
  () => [attrs['aria-describedby'], message.value && messageId].filter(Boolean).join(' ') || undefined,
)
</script>

<template>
  <div class="flex flex-col gap-space-sm">
    <label :for="id" class="font-body-md text-body-md text-on-surface-variant">{{ label }}</label>
    <input
      v-bind="$attrs"
      :id="id"
      :type="type"
      :value="modelValue"
      class="h-12 w-full rounded border bg-surface-container-low px-space-md font-body-lg text-body-lg text-on-surface"
      :class="errorMessage ? 'border-error' : 'border-outline'"
      :aria-invalid="errorMessage ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="emit('update:modelValue', $event.target.value)"
    />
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
