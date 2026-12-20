<script setup>
// 회원 관리 (관리자): 이름 검색, 탈퇴 여부로 거르기, 목록. 조합: admin
import { AdminGuard, AdminMemberSearch, AdminMemberTable, useAdminAccess, useAdminMembers } from '@/features/admin'

const { isAdmin, loading, errorMessage, retry } = useAdminAccess()
const { search, submitSearch, list, emptyMessage } = useAdminMembers({ enabled: isAdmin })
</script>

<template>
  <main
    class="mx-auto flex w-full max-w-page flex-col gap-space-md px-margin py-space-lg md:px-margin-desktop md:py-space-xl"
  >
    <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface md:font-headline-lg md:text-headline-lg">
      회원 관리
    </h1>

    <AdminGuard :is-admin="isAdmin" :loading="loading" :error-message="errorMessage" @retry="retry">
      <AdminMemberSearch v-model="search" @submit="submitSearch" />
      <AdminMemberTable
        :items="list.items"
        :empty-message="emptyMessage"
        :loading="list.loading"
        :error-message="list.errorMessage"
        :has-next="list.hasNext"
        :loading-more="list.loadingMore"
        @load-more="list.loadMore"
        @retry="list.retry"
      />
    </AdminGuard>
  </main>
</template>
