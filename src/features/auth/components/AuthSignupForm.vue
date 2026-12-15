<script setup>
// 회원가입 폼. 입력 모양은 AuthLoginForm과 같다. 버튼은 DESIGN.md button-primary, 전체 오류는 alert-error.
// shared/ui의 Button, TextField, ErrorNotice가 생기면 그것으로 바꾼다 (docs/FOUNDATION.md 6).
import { nextTick, useId, useTemplateRef, watch } from 'vue'

const props = defineProps({
  modelValue: { type: Object, required: true }, // { email, password, name, nickname, phone }
  fieldErrors: { type: Object, default: () => ({}) }, // 필드 이름 → 문구
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['update:modelValue', 'submit'])

const fields = [
  { name: 'email', label: '이메일', type: 'email', autocomplete: 'username' },
  {
    name: 'password',
    label: '비밀번호',
    type: 'password',
    autocomplete: 'new-password',
    hint: '영문, 숫자, 특수문자로 8~20자',
  },
  { name: 'name', label: '이름', type: 'text', autocomplete: 'name' },
  { name: 'nickname', label: '닉네임', type: 'text', autocomplete: 'nickname' },
  { name: 'phone', label: '휴대폰 번호', type: 'tel', autocomplete: 'tel-national', hint: '010으로 시작하는 11자리' },
]

const id = useId()
const formElement = useTemplateRef('formElement')

const inputClass =
  'h-12 w-full rounded border bg-surface-container-low px-space-md font-body-lg text-body-lg text-on-surface'

function update(name, value) {
  emit('update:modelValue', { ...props.modelValue, [name]: value })
}

/** 오류 문구가 있으면 힌트 대신 오류를 읽어 준다 */
function describedBy(field) {
  if (props.fieldErrors[field.name]) return `${id}-${field.name}-error`
  return field.hint ? `${id}-${field.name}-hint` : undefined
}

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
  <form ref="formElement" class="flex flex-col gap-space-lg" novalidate @submit.prevent="submit">
    <div v-for="field in fields" :key="field.name" class="flex flex-col gap-space-sm">
      <label :for="`${id}-${field.name}`" class="font-body-md text-body-md text-on-surface-variant">
        {{ field.label }}
      </label>
      <input
        :id="`${id}-${field.name}`"
        :name="field.name"
        :type="field.type"
        :autocomplete="field.autocomplete"
        :value="modelValue[field.name]"
        :class="[inputClass, fieldErrors[field.name] ? 'border-error' : 'border-outline']"
        :aria-invalid="fieldErrors[field.name] ? 'true' : undefined"
        :aria-describedby="describedBy(field)"
        required
        @input="update(field.name, $event.target.value)"
      />
      <p v-if="fieldErrors[field.name]" :id="`${id}-${field.name}-error`" class="font-body-sm text-body-sm text-error">
        {{ fieldErrors[field.name] }}
      </p>
      <p
        v-else-if="field.hint"
        :id="`${id}-${field.name}-hint`"
        class="font-body-sm text-body-sm text-on-surface-variant"
      >
        {{ field.hint }}
      </p>
    </div>
    <p
      v-if="errorMessage"
      role="alert"
      class="rounded bg-error-container p-space-md font-body-md text-body-md text-on-error-container"
    >
      {{ errorMessage }}
    </p>
    <button
      type="submit"
      class="flex h-14 w-full items-center justify-center gap-space-sm rounded-md bg-primary-container text-on-primary-container shadow-glow-primary transition hover:shadow-glow-primary-strong active:scale-97 aria-busy:cursor-progress aria-busy:hover:shadow-glow-primary"
      :disabled="loading"
      :aria-busy="loading"
    >
      <span
        v-if="loading"
        aria-hidden="true"
        class="size-5 animate-spin rounded-full border-2 border-on-primary-container border-t-transparent"
      ></span>
      <span v-if="loading" class="font-body-lg text-body-lg">가입하는 중이에요</span>
      <span v-else class="font-label-numeric text-label-numeric">가입하기</span>
    </button>
  </form>
</template>
