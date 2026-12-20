<script setup>
// 모든 화면 위의 공통 헤더. 스크롤하면 함께 올라간다 (카운트다운과 구매 버튼을 가리지 않게).
// 라우트 meta.logoOnly: 로고만 보여 준다. 결제 시간이 1분이라 결제 중에 메뉴를 잘못 누르지 않게 한다.
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/features/auth'
import AppAdminLink from './AppAdminLink.vue'

const route = useRoute()
const router = useRouter()
const { isLoggedIn, logout } = useAuth()

// 첫 화면으로 이동하기 전(name 없음)에는 어떤 화면인지 몰라서 메뉴를 그리지 않는다.
const showMenu = computed(() => Boolean(route.name) && !route.meta.logoOnly)

// 로그인하면 보던 화면으로 돌아온다. 회원가입 화면에서는 그 화면이 받은 redirect를 그대로 넘긴다.
const loginLocation = computed(() => {
  const redirect = route.name === 'signup' ? route.query.redirect : route.fullPath
  return { name: 'login', query: redirect ? { redirect } : {} }
})

function leave() {
  logout()
  router.push({ name: 'event-list' })
}

const menuItem =
  'inline-flex h-12 items-center rounded px-space-sm font-label-badge text-label-badge transition hover:text-on-surface'
const menuColor = (current) => (current ? 'text-on-surface' : 'text-on-surface-variant')
</script>

<template>
  <header class="mx-auto flex w-full max-w-page items-center justify-between gap-space-md px-margin md:px-margin-desktop">
    <RouterLink
      :to="{ name: 'event-list' }"
      class="inline-flex h-14 items-center rounded font-headline-md text-headline-md text-primary"
      >Kift</RouterLink
    >
    <nav v-if="showMenu" aria-label="주 메뉴" class="-mr-space-sm flex items-center gap-space-sm">
      <template v-if="isLoggedIn">
        <AppAdminLink :class="menuItem" />
        <RouterLink :to="{ name: 'my-products' }" :class="[menuItem, menuColor(route.name === 'my-products')]"
          >내 상품</RouterLink
        >
        <button type="button" :class="[menuItem, menuColor(false)]" @click="leave">로그아웃</button>
      </template>
      <RouterLink v-else-if="route.name !== 'login'" :to="loginLocation" :class="[menuItem, menuColor(false)]"
        >로그인</RouterLink
      >
    </nav>
  </header>
</template>
