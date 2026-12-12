<template>
    <svg
        :viewBox='`0 0 ${RIDGE_WIDTH} ${RIDGE_HEIGHT}`'
        class='band-ridge'
        role='img'
        :aria-label='label'
    >
        <defs>
            <clipPath :id='uid'>
                <path :d='RIDGE_OUTLINE' />
            </clipPath>
        </defs>
        <g :clip-path='`url(#${uid})`'>
            <rect
                v-for='(cut, i) in RIDGE_CUTS'
                :key='i'
                x='0'
                :y='RIDGE_HEIGHT * cut[0]'
                :width='RIDGE_WIDTH'
                :height='RIDGE_HEIGHT * (cut[1] - cut[0]) + 0.5'
                :fill='i === lit ? levelOf(ratings[i] ?? 0).colour : "currentColor"'
                :fill-opacity='i === lit ? 1 : 0.1'
            />
            <line
                v-for='y in [0.36, 0.66]'
                :key='y'
                x1='0'
                :x2='RIDGE_WIDTH'
                :y1='RIDGE_HEIGHT * y'
                :y2='RIDGE_HEIGHT * y'
                stroke='var(--tblr-bg-surface, #182433)'
                stroke-width='2'
            />
        </g>
        <path
            :d='RIDGE_OUTLINE'
            fill='none'
            stroke='currentColor'
            stroke-opacity='0.5'
            stroke-width='1.5'
            stroke-linejoin='round'
        />
    </svg>
</template>

<script setup lang='ts'>
import { computed } from 'vue';
import { RIDGE_CUTS, RIDGE_HEIGHT, RIDGE_OUTLINE, RIDGE_WIDTH } from './geometry.ts';
import { levelOf, ratingLabel } from './levels.ts';

let counter = 0;

function nextId(): string {
    counter += 1;
    return `band-ridge-${counter}`;
}

const props = defineProps<{
    /** The ratings of the three bands, from the highest down */
    ratings: number[];
    /** The band that has its colour, as an index into `ratings`. The others are faint */
    lit: number;
}>();

// Ids in an inline SVG are shared by the whole page, so each ridge has its own
const uid = nextId();

const label = computed(() => `Band ${props.lit + 1} of ${props.ratings.length}: ${ratingLabel(props.ratings[props.lit] ?? 0)}`);
</script>

<style scoped>
.band-ridge {
    display: block;
    width: 72px;
    height: auto;
    color: var(--tblr-body-color, currentColor);
}
</style>
