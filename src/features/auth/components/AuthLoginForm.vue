<script setup>
// 로그인 폼. 버튼은 DESIGN.md button-primary, 오류는 alert-error.
// shared/ui의 Button, TextField, ErrorNotice가 생기면 그것으로 바꾼다 (docs/FOUNDATION.md 6).
import { ref, useId } from 'vue'

const props = defineProps({
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['submit'])

const email = ref('')
const password = ref('')
const id = useId()
const errorId = `${id}-error`

const inputClass =
  'h-12 w-full rounded border border-outline bg-surface-container-low px-space-md font-body-lg text-body-lg text-on-surface'

function submit() {
  if (props.loading) return
  emit('submit', { email: email.value, password: password.value })
}
</script>

<template>
  <form class="flex flex-col gap-space-lg" @submit.prevent="submit">
    <div class="flex flex-col gap-space-sm">
      <label :for="`${id}-email`" class="font-body-md text-body-md text-on-surface-variant">이메일</label>
      <input
        :id="`${id}-email`"
        v-model="email"
        type="email"
        name="email"
        autocomplete="username"
        required
        :class="inputClass"
        :aria-describedby="errorMessage ? errorId : undefined"
      />
    </div>
    <div class="flex flex-col gap-space-sm">
      <label :for="`${id}-password`" class="font-body-md text-body-md text-on-surface-variant">비밀번호</label>
      <input
        :id="`${id}-password`"
        v-model="password"
        type="password"
        name="password"
        autocomplete="current-password"
        required
        :class="inputClass"
        :aria-describedby="errorMessage ? errorId : undefined"
      />
    </div>
    <p
      v-if="errorMessage"
      :id="errorId"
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
      <span v-if="loading" class="font-body-lg text-body-lg">로그인하는 중이에요</span>
      <span v-else class="font-label-numeric text-label-numeric">로그인하기</span>
    </button>
  </form>
</template>
