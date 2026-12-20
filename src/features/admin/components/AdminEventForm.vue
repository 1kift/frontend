<script setup>
// 이벤트 등록·수정 폼. 시각은 한국 시각이다.
import { computed } from 'vue'
import SelectField from '@/shared/ui/SelectField.vue'
import TextField from '@/shared/ui/TextField.vue'
import AdminEditorForm from './AdminEditorForm.vue'

const props = defineProps({
  mode: { type: String, required: true, validator: (value) => ['create', 'edit'].includes(value) },
  modelValue: { type: Object, required: true }, // { productCode, price, stock, openAt, closeAt } 모두 글자
  productOptions: { type: Array, required: true }, // { value: 상품 코드, label }[]
  fieldErrors: { type: Object, default: () => ({}) }, // 필드 이름 → 문구
  ready: { type: Boolean, required: true },
  loadErrorMessage: { type: String, default: null },
  loading: { type: Boolean, default: false },
  errorMessage: { type: String, default: null },
})
const emit = defineEmits(['update:modelValue', 'submit', 'close', 'retry'])

const isEdit = computed(() => props.mode === 'edit')

const fields = [
  { name: 'price', label: '판매 가격(원)', type: 'text', inputmode: 'numeric' },
  { name: 'stock', label: '수량(개)', type: 'text', inputmode: 'numeric', hint: '상품 재고에서 이만큼 옮겨 와요.' },
  {
    name: 'openAt',
    label: '시작 시각(한국 시각)',
    type: 'datetime-local',
    hint: '시작한 뒤에는 수정하거나 삭제할 수 없어요.',
  },
  { name: 'closeAt', label: '종료 시각(한국 시각)', type: 'datetime-local' },
]

function update(name, value) {
  emit('update:modelValue', { ...props.modelValue, [name]: value })
}
</script>

<template>
  <AdminEditorForm
    :title="isEdit ? '이벤트 수정' : '이벤트 등록'"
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
    <SelectField
      :model-value="modelValue.productCode"
      label="상품"
      name="productCode"
      :options="productOptions"
      :error-message="fieldErrors.productCode"
      required
      @update:model-value="update('productCode', $event)"
    />
    <div class="grid gap-space-lg md:grid-cols-2">
      <TextField
        v-for="field in fields"
        :key="field.name"
        :model-value="modelValue[field.name]"
        :label="field.label"
        :type="field.type"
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
