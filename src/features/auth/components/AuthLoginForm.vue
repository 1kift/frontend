<script setup>
// 로그인 폼
import { ref, useId } from 'vue'
import Button from '@/shared/ui/Button.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'
import TextField from '@/shared/ui/TextField.vue'

const props = defineProps({
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['submit'])

const email = ref('')
const password = ref('')
const errorId = useId()

function submit() {
  if (props.loading) return
  emit('submit', { email: email.value, password: password.value })
}
</script>

<template>
  <form class="flex flex-col gap-space-lg" @submit.prevent="submit">
    <TextField
      v-model="email"
      label="이메일"
      type="email"
      name="email"
      autocomplete="username"
      required
      :aria-describedby="errorMessage ? errorId : undefined"
    />
    <TextField
      v-model="password"
      label="비밀번호"
      type="password"
      name="password"
      autocomplete="current-password"
      required
      :aria-describedby="errorMessage ? errorId : undefined"
    />
    <ErrorNotice v-if="errorMessage" :id="errorId" :error-message="errorMessage" />
    <Button type="submit" :loading="loading" loading-text="로그인하는 중이에요">로그인하기</Button>
  </form>
</template>
