<script setup>
// 회원 검색. 서버는 이름으로만 찾는다 (ADR-020).
import { MEMBER_FILTER } from '../model/admin.model'
import AdminSearchForm from './AdminSearchForm.vue'

defineProps({
  modelValue: { type: Object, required: true }, // { keyword: string, filter: MEMBER_FILTER 값 }
})
const emit = defineEmits(['update:modelValue', 'submit'])

const filters = [
  { value: MEMBER_FILTER.ALL, label: '모든 회원' },
  { value: MEMBER_FILTER.ACTIVE, label: '활동 중인 회원' },
  { value: MEMBER_FILTER.WITHDRAWN, label: '탈퇴한 회원' },
]
</script>

<template>
  <AdminSearchForm
    :model-value="modelValue"
    title="회원 검색"
    keyword-label="이름"
    :max-length="10"
    :filters="filters"
    @update:model-value="emit('update:modelValue', $event)"
    @submit="emit('submit')"
  />
</template>
