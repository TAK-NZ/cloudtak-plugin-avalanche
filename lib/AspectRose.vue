<template>
    <svg
        viewBox='-2 -2 108 108'
        class='aspect-rose'
        role='img'
        :aria-label='label'
    >
        <template
            v-for='ring in ROSE_RINGS'
            :key='ring.key'
        >
            <path
                v-for='aspect in ASPECTS'
                :key='`${ring.key}-${aspect}`'
                :d='sectorPath(aspect, ring.inner, ring.outer)'
                :fill='affected(ring.key).includes(aspect) ? colours[ring.key] : "none"'
                stroke='currentColor'
                :stroke-opacity='affected(ring.key).includes(aspect) ? 0.7 : 0.28'
                stroke-width='1'
            />
        </template>
        <text
            v-for='letter in LETTERS'
            :key='letter.text'
            :x='letterPosition(letter.degrees).x'
            :y='letterPosition(letter.degrees).y'
            text-anchor='middle'
            font-size='9'
            fill='currentColor'
            opacity='0.7'
            v-text='letter.text'
        />
    </svg>
</template>

<script setup lang='ts'>
import { computed } from 'vue';
import { ASPECTS } from './parse.ts';
import type { Aspect, Problem } from './parse.ts';
import { ROSE_RINGS, describeAspects, letterPosition, sectorPath } from './geometry.ts';

const LETTERS = [
    { text: 'N', degrees: 0 },
    { text: 'E', degrees: 90 },
    { text: 'S', degrees: 180 },
    { text: 'W', degrees: 270 },
];

const props = defineProps<{
    problem: Problem;
    /** The colour of the sectors of each ring: that of the rating of the band it stands for */
    colours: { highAlpine: string; alpine: string };
}>();

function affected(ring: 'highAlpine' | 'alpine'): Aspect[] {
    return ring === 'highAlpine' ? props.problem.aspectsHighAlpine : props.problem.aspectsAlpine;
}

const label = computed(() =>
    `Aspects: High Alpine ${describeAspects(props.problem.aspectsHighAlpine)}; Alpine ${describeAspects(props.problem.aspectsAlpine)}`
);
</script>

<style scoped>
.aspect-rose {
    display: block;
    width: 96px;
    height: 96px;
    color: var(--tblr-body-color, currentColor);
}
</style>
