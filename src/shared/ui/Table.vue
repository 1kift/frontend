<script setup>
// 목록 표 (DESIGN.md "표"). 칸은 글자 그대로 그리고, 모양을 바꿀 열만 열 이름(key)의 슬롯을 쓴다.
// <Table caption="상품 목록" :columns="columns" :rows="products" row-key="code">
//   <template #price="{ value }">{{ formatKrw(value) }}</template>
//   <template #actions="{ row }"><Button variant="secondary" :aria-label="`${row.name} 수정`">수정</Button></template>
// </Table>
// 칸은 줄바꿈하지 않는다. 긴 글은 슬롯 안에서 whitespace-normal로 푼다.
// 폭이 모자라면 바깥 틀 안에서만 가로로 스크롤한다. 키보드로 스크롤할 수 있게 틀이 포커스를 받는다.
defineProps({
  caption: { type: String, required: true }, // 화면에는 보이지 않는 표 이름
  columns: { type: Array, required: true }, // { key: string, label: string, align?: 'end' }[]. 금액과 수량은 'end'
  rows: { type: Array, required: true },
  rowKey: { type: String, required: true }, // 줄마다 다른 값이 들어 있는 필드 이름
})
</script>

<template>
  <div role="region" :aria-label="caption" tabindex="0" class="overflow-x-auto rounded-md bg-surface-container">
    <table class="w-full border-collapse text-left whitespace-nowrap">
      <caption class="sr-only">
        {{ caption }}
      </caption>
      <thead class="bg-surface-container-low">
        <tr>
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            class="px-space-md py-space-sm font-label-badge text-label-badge text-on-surface-variant"
            :class="{ 'text-right': column.align === 'end' }"
          >
            {{ column.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row[rowKey]" class="border-t border-surface-container-highest">
          <td
            v-for="column in columns"
            :key="column.key"
            class="px-space-md py-space-sm font-body-md text-body-md text-on-surface"
            :class="{ 'text-right': column.align === 'end' }"
          >
            <slot :name="column.key" :row="row" :value="row[column.key]">{{ row[column.key] }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
