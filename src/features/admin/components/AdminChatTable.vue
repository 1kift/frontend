<script setup>
// 최근 채팅 표. 관리자가 쓴 채팅은 숨길 수만 있다 (경고와 정지는 서버가 거절한다: FORBIDDEN).
// 내용은 글자 그대로 그린다 (XSS). 서버가 가린 채팅은 "*****"로 온다.
import Button from '@/shared/ui/Button.vue'
import { formatChatTime } from '../model/admin.model'
import AdminList from './AdminList.vue'

defineProps({
  items: { type: Array, default: null }, // { chatId, nickname, content, role, sentAt }[]. 아직 불러오지 않았으면 null
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['hide', 'warn', 'ban', 'retry']) // hide, warn, ban은 채팅을 넘긴다

const columns = [
  { key: 'sentAt', label: '시각' },
  { key: 'nickname', label: '닉네임' },
  { key: 'content', label: '내용' },
  { key: 'actions', label: '관리', align: 'end' },
]

const isAdmin = (chat) => chat.role === 'ADMIN'

/** 버튼 이름에 쓰는 채팅의 앞부분. 같은 사람이 같은 시각에 여러 개를 쓸 수 있어서 내용으로 구분한다. */
function nameOf({ nickname, content }) {
  const letters = [...content]
  return `${nickname}: ${letters.length > 20 ? `${letters.slice(0, 20).join('')}…` : content}`
}
</script>

<template>
  <AdminList
    caption="최근 채팅"
    :columns="columns"
    row-key="chatId"
    :items="items"
    empty-message="최근 24시간 동안 쓴 채팅이 없어요."
    :loading="loading"
    :error-message="errorMessage"
    @retry="emit('retry')"
  >
    <template #sentAt="{ value }">{{ formatChatTime(value) }}</template>
    <template #nickname="{ row }">{{ row.nickname }}{{ isAdmin(row) ? ' (관리자)' : '' }}</template>
    <template #content="{ value }">
      <span class="block min-w-2xs wrap-anywhere whitespace-pre-wrap">{{ value }}</span>
    </template>
    <template #actions="{ row }">
      <span class="inline-flex gap-space-sm">
        <Button variant="secondary" :aria-label="`${nameOf(row)} 숨기기`" @click="emit('hide', row)">숨기기</Button>
        <template v-if="!isAdmin(row)">
          <Button variant="secondary" :aria-label="`${nameOf(row)} 경고`" @click="emit('warn', row)">경고</Button>
          <Button variant="secondary" :aria-label="`${nameOf(row)} 정지`" @click="emit('ban', row)">정지</Button>
        </template>
      </span>
    </template>
  </AdminList>
</template>
