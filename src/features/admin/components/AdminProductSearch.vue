<script setup>
// 상품 검색: 검색어는 찾기를 눌러야, 보기 조건은 고르면 바로 적용한다.
import Button from '@/shared/ui/Button.vue'
import SelectField from '@/shared/ui/SelectField.vue'
import TextField from '@/shared/ui/TextField.vue'
import { PRODUCT_FILTER } from '../model/admin.model'

const props = defineProps({
  modelValue: { type: Object, required: true }, // { keyword: string, filter: PRODUCT_FILTER 값 }
})
const emit = defineEmits(['update:modelValue', 'submit'])

const filters = [
  { value: PRODUCT_FILTER.ACTIVE, label: '판매 중인 상품' },
  { value: PRODUCT_FILTER.ALL, label: '삭제한 상품 포함' },
]

function update(changed) {
  emit('update:modelValue', { ...props.modelValue, ...changed })
}

function selectFilter(filter) {
  update({ filter })
  emit('submit')
}
</script>

<template>
  <form
    role="search"
    aria-label="상품 검색"
    class="flex flex-col gap-space-md md:flex-row md:items-end"
    @submit.prevent="emit('submit')"
  >
    <!-- TextField에 준 class는 안쪽 input에 붙어서 바깥에서 폭을 정한다. -->
    <div class="md:grow">
      <TextField
        :model-value="modelValue.keyword"
        label="상품 이름이나 코드"
        type="search"
        name="keyword"
        maxlength="20"
        autocomplete="off"
        @update:model-value="update({ keyword: $event })"
      />
    </div>
    <SelectField
      :model-value="modelValue.filter"
      label="보기"
      name="filter"
      :options="filters"
      @update:model-value="selectFilter"
    />
    <Button type="submit" variant="secondary">찾기</Button>
  </form>
</template>
