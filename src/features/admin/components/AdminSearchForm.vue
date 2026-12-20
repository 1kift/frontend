<script setup>
// 목록 위의 검색 줄. 상품과 회원이 함께 쓴다. 검색어는 찾기를 눌러야, 보기 조건은 고르면 바로 적용한다.
import Button from '@/shared/ui/Button.vue'
import SelectField from '@/shared/ui/SelectField.vue'
import TextField from '@/shared/ui/TextField.vue'

const props = defineProps({
  modelValue: { type: Object, required: true }, // { keyword: string, filter: string }
  title: { type: String, required: true }, // 화면 낭독기가 읽는 이름
  keywordLabel: { type: String, required: true },
  maxLength: { type: Number, required: true }, // 백엔드가 받는 검색어 길이
  filters: { type: Array, required: true }, // { value, label }[]
})
const emit = defineEmits(['update:modelValue', 'submit'])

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
    :aria-label="title"
    class="flex flex-col gap-space-md md:flex-row md:items-end"
    @submit.prevent="emit('submit')"
  >
    <!-- TextField에 준 class는 안쪽 input에 붙어서 바깥에서 폭을 정한다. -->
    <div class="md:grow">
      <TextField
        :model-value="modelValue.keyword"
        :label="keywordLabel"
        type="search"
        name="keyword"
        :maxlength="maxLength"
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
