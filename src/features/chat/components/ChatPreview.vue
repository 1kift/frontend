<script setup>
import { computed, ref } from 'vue'
import ErrorNotice from '@/shared/ui/ErrorNotice.vue'
import ChatLayout from './ChatLayout.vue'
import ChatPanel from './ChatPanel.vue'

const props = defineProps({
  demo: { type: Boolean, default: false },
  isAdmin: { type: Boolean, default: false },
  sanctionedUsers: { type: Array, default: () => [] },
  hasNext: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['select', 'loadMore', 'retry'])

const sampleMessages = [
  { nickname: '커피한잔', content: '안녕하세요! 오늘도 커피 기다리고 있어요.' },
  { nickname: '다람쥐', content: '저도요. 점심시간에 동료랑 같이 보러 왔어요.' },
  { nickname: '달빛산책', content: '지난번에 받은 커피를 오늘 마셨어요.' },
  { nickname: '구름빵', content: '오늘 처음 왔어요. 다들 반가워요!' },
  { nickname: '햇살모아', content: '어서 오세요. 저도 친구한테 듣고 왔어요.' },
  { nickname: '커피한잔', content: '커피는 역시 아이스죠.' },
  { nickname: '다람쥐', content: '저는 날씨가 추워서 따뜻한 걸로 마시려고요.' },
  { nickname: '구름빵', content: '여기서 이야기하다 보니 시간 잘 가네요.' },
  { nickname: '달빛산책', content: '다들 오후도 힘내세요!' },
  { nickname: '햇살모아', content: '좋은 하루 보내세요!' },
]

const sampleSanctionedUsers = [
  { id: '1', nickname: '별사탕', type: 'WARNING', reason: 'SPAM', content: '선착순! 선착순! 선착순! 선착순!' },
  { id: '2', nickname: '바다소리', type: 'BAN', reason: 'ADVERTISEMENT', content: '할인 쿠폰 판매해요. 제 프로필에서 구매하세요.' },
]

// 계정 전환은 서버와 통신하지 않는 예시 화면에서만 제공한다.
const demoAdmin = ref(false)
const panelProps = computed(() => {
  const isAdmin = props.demo ? demoAdmin.value : props.isAdmin
  const users = props.demo ? sampleSanctionedUsers : props.sanctionedUsers
  return {
    isAdmin,
    sanctionedUsers: isAdmin ? users : [],
    hasNext: props.hasNext,
    loading: props.loading,
    errorMessage: props.errorMessage,
  }
})

const messages = ref(sampleMessages.map((message, index) => ({ id: String(index), ...message })))
const drafts = ref({ user: '', admin: '' })
const account = computed(() => panelProps.value.isAdmin ? 'admin' : 'user')
const draft = computed({
  get: () => drafts.value[account.value],
  set: (value) => { drafts.value[account.value] = value },
})
let nextMessageId = sampleMessages.length

function submitMessage(content) {
  messages.value.push({ id: String(nextMessageId++), nickname: '미리보기 사용자', content })
  draft.value = ''
}
</script>

<template>
  <div class="py-space-lg">
    <ChatLayout @toggle="emit('select', null)">
      <div v-if="demo">
        <h1 class="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg">
          채팅 미리보기
        </h1>
        <p class="mt-space-sm font-body-md text-body-md text-on-surface-variant">
          예시 계정을 선택해 채팅 화면을 확인해 보세요.
        </p>
        <div role="group" aria-label="예시 계정" class="mt-space-lg inline-flex gap-space-xs rounded-md bg-surface-container p-space-xs">
          <button
            v-for="admin in [false, true]"
            :key="String(admin)"
            type="button"
            :aria-pressed="demoAdmin === admin"
            class="rounded px-space-md py-space-sm font-body-md text-body-md text-on-surface-variant hover:bg-surface-container-high aria-pressed:bg-surface-container-highest aria-pressed:text-secondary-container"
            @click="demoAdmin = admin"
          >
            {{ admin ? '관리자' : '일반 사용자' }}
          </button>
        </div>
      </div>
      <div v-else>
        <h1 class="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg">
          채팅 미리보기
        </h1>
        <p class="mt-space-sm font-body-md text-body-md text-on-surface-variant">
          로그인한 계정으로 확인해요. 대화와 메시지 전송은 예시예요.
        </p>
        <ErrorNotice v-if="!isAdmin && errorMessage" class="mt-space-md" :error-message="errorMessage" />
        <slot />
      </div>
      <template #chat="{ dismissible, close }">
        <ChatPanel
          :key="account"
          v-model="draft"
          :messages="messages"
          v-bind="panelProps"
          :dismissible="dismissible"
          @select="emit('select', $event)"
          @load-more="emit('loadMore')"
          @retry="emit('retry')"
          @submit="submitMessage"
          @close="close"
        />
      </template>
    </ChatLayout>
  </div>
</template>
