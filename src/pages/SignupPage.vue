<script setup>
// 회원가입. 가입하면 로그인 화면으로 간다 (가입 응답에 토큰이 없어 자동 로그인하지 않는다). 조합: auth
// 주소: /signup?redirect=<로그인 뒤 돌아갈 경로>. 로그인 화면에서 받은 값을 그대로 돌려준다.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AuthSignupForm, useSignupForm } from '@/features/auth'

const route = useRoute()
const router = useRouter()
const { form, fieldErrors, submit, submitting, errorMessage } = useSignupForm()

const redirectQuery = computed(() => (route.query.redirect ? { redirect: route.query.redirect } : {}))

async function signup() {
  // 뒤로 가기로 가입 화면에 돌아오지 않게 replace.
  if (await submit()) router.replace({ name: 'login', query: { ...redirectQuery.value, joined: '1' } })
}
</script>

<template>
  <main class="mx-auto w-full max-w-page px-margin py-space-lg md:px-margin-desktop md:py-space-xl">
    <div class="grid lg:grid-cols-12">
      <section
        class="flex flex-col gap-space-lg rounded-md bg-surface-container p-space-lg md:p-space-xl lg:col-span-6 lg:col-start-4"
      >
        <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface">회원가입</h1>
        <AuthSignupForm
          v-model="form"
          :field-errors="fieldErrors"
          :loading="submitting"
          :error-message="errorMessage"
          @submit="signup"
        />
        <p class="text-center font-body-md text-body-md text-on-surface-variant">
          이미 회원이세요?
          <RouterLink :to="{ name: 'login', query: redirectQuery }" class="text-on-surface underline hover:text-primary"
            >로그인하기</RouterLink
          >
        </p>
      </section>
    </div>
  </main>
</template>
