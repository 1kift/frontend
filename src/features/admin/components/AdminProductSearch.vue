<script setup>
// 상품 검색. 이름과 코드로 찾는다.
import { PRODUCT_FILTER } from '../model/admin.model'
import AdminSearchForm from './AdminSearchForm.vue'

defineProps({
  modelValue: { type: Object, required: true }, // { keyword: string, filter: PRODUCT_FILTER 값 }
})
const emit = defineEmits(['update:modelValue', 'submit'])

const filters = [
  { value: PRODUCT_FILTER.ACTIVE, label: '판매 중인 상품' },
  { value: PRODUCT_FILTER.ALL, label: '삭제한 상품 포함' },
]
</script>

<template>
  <AdminSearchForm
    :model-value="modelValue"
    title="상품 검색"
    keyword-label="상품 이름이나 코드"
    :max-length="20"
    :filters="filters"
    @update:model-value="emit('update:modelValue', $event)"
    @submit="emit('submit')"
  />
</template>
