<script setup>
// 공통 헤더의 관리자 메뉴 (DESIGN.md "공통 헤더"). 권한을 확인하는 중이거나 실패하면 그리지 않는다.
// 헤더와 나눈 이유: 이 컴포넌트가 있을 때만 내 정보를 조회한다. 결제 화면(meta.logoOnly)처럼 메뉴가 없는 곳에서는 조회하지 않는다.
// 헤더는 홈에도 있다. 토큰은 10분이면 만료되므로, 만료돼도 로그인 화면으로 보내지 않는 조회를 쓴다.
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useQuietMeQuery } from '@/features/auth'

const route = useRoute()
const me = useQuietMeQuery()

const isAdmin = computed(() => me.data.value?.role === 'ADMIN')
// 관리자 화면의 라우트 이름은 모두 admin-으로 시작한다 (features/admin/index.js).
const isCurrent = computed(() => String(route.name).startsWith('admin-'))
</script>

<template>
  <RouterLink
    v-if="isAdmin"
    :to="{ name: 'admin-products' }"
    :aria-current="isCurrent ? 'page' : undefined"
    :class="isCurrent ? 'text-on-surface' : 'text-on-surface-variant'"
    >관리자</RouterLink
  >
</template>
