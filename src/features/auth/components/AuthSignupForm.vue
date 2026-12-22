<script setup>
// 회원가입 폼
import { nextTick, useTemplateRef, watch } from 'vue'
import Button from '@/shared/ui/Button.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'
import TextField from '@/shared/ui/TextField.vue'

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
  {
    name: 'phone',
    label: '휴대폰 번호',
    type: 'tel',
    autocomplete: 'tel-national',
    // 번호 인증이 없어서 잘못 입력하면 기프티콘 문자가 가지 않는다 (ADR-018).
    hint: '구매한 기프티콘을 이 번호로 보내 드려요. 010으로 시작하는 11자리를 정확히 입력해 주세요.',
  },
]

const formElement = useTemplateRef('formElement')

function update(name, value) {
  emit('update:modelValue', { ...props.modelValue, [name]: value })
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
    <TextField
      v-for="field in fields"
      :key="field.name"
      :model-value="modelValue[field.name]"
      :label="field.label"
      :type="field.type"
      :name="field.name"
      :autocomplete="field.autocomplete"
      :hint="field.hint"
      :error-message="fieldErrors[field.name]"
      required
      @update:model-value="update(field.name, $event)"
    />
    <ErrorNotice v-if="errorMessage" :error-message="errorMessage" />
    <Button type="submit" :loading="loading" loading-text="가입하는 중이에요">가입하기</Button>
  </form>
</template>
