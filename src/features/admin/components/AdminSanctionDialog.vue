<script setup>
// 채팅 경고·정지 확인 창. 이유를 골라야 보낼 수 있다. v-model은 고른 이유(SANCTION_REASON_LABEL의 key)이고, 고르기 전에는 빈 글자다.
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import Dialog from '@/shared/ui/Dialog.vue'
import SelectField from '@/shared/ui/SelectField.vue'
import { SANCTION_REASON_LABEL, SANCTION_TYPE } from '../model/admin.model'

const props = defineProps({
  open: { type: Boolean, required: true },
  type: { type: String, default: SANCTION_TYPE.WARNING }, // SANCTION_TYPE 값
  nickname: { type: String, default: '' },
  modelValue: { type: String, required: true },
  reasonErrorMessage: { type: String, default: null }, // 이유를 고르지 않았음
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null }, // 제재하지 못한 이유
})
const emit = defineEmits(['update:modelValue', 'submit', 'close'])

const options = [
  { value: '', label: '이유를 골라 주세요' },
  ...Object.entries(SANCTION_REASON_LABEL).map(([value, label]) => ({ value, label })),
]

// 경고 시간과 정지 기준은 서버가 정한다 (docs/API.md "채팅 에러").
const text = computed(() =>
  props.type === SANCTION_TYPE.BAN
    ? {
        title: `${props.nickname} 님을 정지할까요?`,
        effect: '관리자가 해제할 때까지 채팅을 보낼 수 없어요.',
        confirm: '정지하기',
      }
    : {
        title: `${props.nickname} 님에게 경고할까요?`,
        effect: '30초 동안 채팅을 보낼 수 없고, 하루에 경고가 3번이면 정지돼요.',
        confirm: '경고하기',
      },
)

const root = useTemplateRef('root')
watch(
  () => props.reasonErrorMessage,
  async (message) => {
    if (!message) return
    await nextTick()
    root.value?.querySelector('select').focus()
  },
)
</script>

<template>
  <Dialog
    :open="open"
    :title="text.title"
    :confirm-text="text.confirm"
    :loading="loading"
    :error-message="errorMessage"
    @submit="emit('submit')"
    @close="emit('close')"
  >
    <div ref="root" class="flex flex-col gap-space-lg">
      <p>{{ text.effect }}</p>
      <SelectField
        :model-value="modelValue"
        label="이유"
        name="reason"
        :options="options"
        :error-message="reasonErrorMessage"
        :disabled="loading"
        @update:model-value="emit('update:modelValue', $event)"
      />
    </div>
  </Dialog>
</template>
