<script setup>
// 로그인 후 redirect 쿼리의 화면으로 돌아간다. 조합: auth
// 주소: /login?redirect=<돌아갈 경로>. 로그인이 필요한 화면에 들어오거나 토큰이 만료되면 붙는다. 가입하고 오면 joined도 붙는다.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AuthLoginForm, toSafeRedirect, useLogin } from '@/features/auth'

const route = useRoute()
const router = useRouter()
const { login, loggingIn, errorMessage } = useLogin()

const redirect = computed(() => route.query.redirect)

async function submit(account) {
  // 뒤로 가기로 로그인 화면에 돌아오지 않게 replace.
  if (await login(account)) router.replace(toSafeRedirect(redirect.value))
}
</script>

<template>
  <main class="mx-auto w-full max-w-page px-margin py-space-lg md:px-margin-desktop md:py-space-xl">
    <div class="grid lg:grid-cols-12">
      <section
        class="flex flex-col gap-space-lg rounded-md bg-surface-container p-space-lg md:p-space-xl lg:col-span-6 lg:col-start-4"
      >
        <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface">로그인</h1>
        <p v-if="route.query.joined" role="status" class="font-body-md text-body-md text-on-surface">
          가입했어요. 이제 로그인해 주세요.
        </p>
        <p v-else-if="redirect" class="font-body-md text-body-md text-on-surface-variant">
          로그인이 필요해요. 로그인하면 보던 화면으로 돌아가요.
        </p>
        <AuthLoginForm :loading="loggingIn" :error-message="errorMessage" @submit="submit" />
        <p class="text-center font-body-md text-body-md text-on-surface-variant">
          아직 회원이 아니세요?
          <RouterLink
            :to="{ name: 'signup', query: redirect ? { redirect } : {} }"
            class="text-on-surface underline hover:text-primary"
            >회원가입하기</RouterLink
          >
        </p>
      </section>
    </div>
  </main>
</template>
