<script setup>
// 관리자 메뉴 (DESIGN.md "관리자 메뉴"). 글자, 색, 높이는 공통 헤더(app/AppHeader.vue)의 메뉴와 같다.
import { RouterLink, useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

// 화면마다 PR이 따로 머지되므로 라우트가 등록된 화면만 보여 준다 (없는 이름으로 링크를 만들면 오류가 난다).
const items = [
  { name: 'admin-products', label: '상품' },
  { name: 'admin-events', label: '이벤트' },
  { name: 'admin-members', label: '회원' },
  { name: 'admin-chats', label: '채팅' },
].filter((item) => router.hasRoute(item.name))
</script>

<template>
  <!-- 첫 글자를 페이지의 왼쪽 줄에 맞춘다. -->
  <nav aria-label="관리자 메뉴" class="-ml-space-sm flex items-center gap-space-sm">
    <!-- 지금 보는 화면의 aria-current="page"는 RouterLink가 붙인다. -->
    <RouterLink
      v-for="item in items"
      :key="item.name"
      :to="{ name: item.name }"
      class="inline-flex h-12 items-center rounded px-space-sm font-label-badge text-label-badge transition hover:text-on-surface"
      :class="route.name === item.name ? 'text-on-surface' : 'text-on-surface-variant'"
      >{{ item.label }}</RouterLink
    >
  </nav>
</template>
