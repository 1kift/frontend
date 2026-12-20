<script setup>
// 관리자 화면의 공통 틀. 관리자일 때만 메뉴와 내용(기본 슬롯)을 그린다 (ADR-020). h1 바로 아래에 둔다.
// 값은 useAdminAccess()에서 받는다: <AdminGuard :is-admin="isAdmin" :loading="loading" :error-message="errorMessage" @retry="retry">
import Button from '@/shared/ui/Button.vue'
import EmptyState from '@/shared/ui/EmptyState.vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'
import AdminMenu from './AdminMenu.vue'

defineProps({
  isAdmin: { type: Boolean, required: true },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['retry'])
</script>

<template>
  <div class="flex flex-col gap-space-lg">
    <template v-if="isAdmin">
      <AdminMenu />
      <slot />
    </template>
    <p v-else-if="loading" role="status" class="font-body-md text-body-md text-on-surface-variant">
      관리자인지 확인하고 있어요.
    </p>
    <ErrorNotice v-else-if="errorMessage" :error-message="errorMessage" retry-label="다시 시도" @retry="emit('retry')" />
    <EmptyState v-else message="관리자만 볼 수 있는 화면이에요.">
      <template #actions>
        <Button variant="secondary" :to="{ name: 'event-list' }">홈으로 가기</Button>
      </template>
    </EmptyState>
  </div>
</template>
