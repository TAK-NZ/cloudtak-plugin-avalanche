<template>
    <span
        class='badge'
        :class='big ? "fs-3 px-3 py-2" : "fs-5"'
        :style='`background-color: ${level.colour}; color: ${level.text}`'
        v-text='ratingLabel(rating)'
    />
</template>

<script setup lang='ts'>
import { computed } from 'vue';
import { levelOf, ratingLabel } from './levels.ts';

const props = defineProps<{
    rating: number;
    big?: boolean;
}>();

const level = computed(() => levelOf(props.rating));
</script>
