<script setup>
// 상품 등록·수정 폼
import { computed } from 'vue'
import TextField from '@/shared/ui/TextField.vue'
import AdminEditorForm from './AdminEditorForm.vue'

const props = defineProps({
  mode: { type: String, required: true, validator: (value) => ['create', 'edit'].includes(value) },
  modelValue: { type: Object, required: true }, // { code, name, price, stock } 모두 글자
  fieldErrors: { type: Object, default: () => ({}) }, // 필드 이름 → 문구
  ready: { type: Boolean, required: true },
  loadErrorMessage: { type: String, default: null },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['update:modelValue', 'submit', 'close', 'retry'])

const isEdit = computed(() => props.mode === 'edit')

const FIELDS = [
  { name: 'code', label: '상품 코드', hint: '영문, 숫자, 하이픈(-)으로 20자까지. 나중에 바꿀 수 없어요.' },
  { name: 'name', label: '상품 이름', hint: '20자까지' },
  { name: 'price', label: '정가(원)', inputmode: 'numeric' },
  { name: 'stock', label: '재고(개)', inputmode: 'numeric', hint: '이벤트에 배정하고 남은 수량' },
]
const fields = computed(() => FIELDS.filter((field) => !(isEdit.value && field.name === 'code')))

function update(name, value) {
  emit('update:modelValue', { ...props.modelValue, [name]: value })
}
</script>

<template>
  <AdminEditorForm
    :title="isEdit ? '상품 수정' : '상품 등록'"
    :submit-text="isEdit ? '수정하기' : '등록하기'"
    :loading-text="isEdit ? '수정하는 중이에요' : '등록하는 중이에요'"
    :ready="ready"
    :load-error-message="loadErrorMessage"
    :loading="loading"
    :error-message="errorMessage"
    @submit="emit('submit')"
    @close="emit('close')"
    @retry="emit('retry')"
  >
    <p v-if="isEdit" class="font-body-md text-body-md text-on-surface-variant">
      상품 코드 <span class="text-on-surface">{{ modelValue.code }}</span>
    </p>
    <div class="grid gap-space-lg md:grid-cols-2">
      <TextField
        v-for="field in fields"
        :key="field.name"
        :model-value="modelValue[field.name]"
        :label="field.label"
        :name="field.name"
        :inputmode="field.inputmode"
        :hint="field.hint"
        :error-message="fieldErrors[field.name]"
        autocomplete="off"
        required
        @update:model-value="update(field.name, $event)"
      />
    </div>
  </AdminEditorForm>
</template>
