<template>
    <div class='avalanche-tab px-2 py-2'>
        <div
            v-if='!result'
            class='text-center text-secondary py-4'
        >
            This marker has no avalanche forecast.
        </div>
        <TablerInlineAlert
            v-else-if='isUnsupported(result)'
            severity='warning'
            title='Another forecast version'
            :description='`This marker uses forecast version ${result.unsupportedVersion}. This plugin reads version ${SUPPORTED_VERSION}.`'
        />
        <template v-else>
            <!-- The level of the region, what the forecasters say about it, and how long it holds -->
            <div class='d-flex align-items-center gap-2 flex-wrap mb-2'>
                <LevelBadge
                    :rating='overall(forecast)'
                    :big='true'
                />
                <span
                    v-if='validity'
                    class='small text-secondary ms-auto'
                    v-text='validity'
                />
            </div>
            <TablerInlineAlert
                v-if='isExpired && !closed'
                severity='warning'
                title='This forecast has expired'
                description='It is the latest the forecasting service has published for this region. Check the full forecast before you rely on it.'
            />
            <div
                v-if='closed'
                class='notice mb-2'
            >
                <div class='fw-bold mb-1'>
                    The forecasting centre is closed for the season
                </div>
                <div
                    v-if='forecast.summary'
                    class='small text-pre'
                    v-text='forecast.summary'
                />
            </div>
            <p
                v-else-if='forecast.summary'
                class='fw-bold mb-2 text-pre'
                v-text='forecast.summary'
            />
            <div
                v-if='forecast.issued !== undefined'
                class='small text-secondary mb-3'
            >
                {{ closed ? 'Last forecast issued' : 'Issued' }} <b class='text-body'>{{ formatWhen(forecast.issued) }}</b> ({{ relative(forecast.issued, now) }})
                <template v-if='forecast.expires !== undefined && !closed'>
                    <br>Valid until <b class='text-body'>{{ formatWhen(forecast.expires) }}</b> ({{ relative(forecast.expires, now) }})
                </template>
            </div>

            <!-- The three elevation bands -->
            <template v-if='!closed && forecast.bands.length'>
                <div class='section-title'>
                    Danger by elevation
                </div>
                <div class='bands'>
                    <div
                        v-for='(band, i) in forecast.bands'
                        :key='i'
                        class='band'
                    >
                        <BandRidge
                            v-if='forecast.bands.length === 3'
                            :ratings='ratings'
                            :lit='i'
                        />
                        <div class='band-main'>
                            <div class='d-flex align-items-baseline flex-wrap gap-2 mb-1'>
                                <strong v-text='band.name ?? `Band ${i + 1}`' />
                                <span
                                    class='small text-secondary'
                                    v-text='formatLimits(band.min, band.max)'
                                />
                            </div>
                            <div class='mb-1'>
                                <LevelBadge :rating='band.rating' />
                            </div>
                            <div
                                v-if='band.description'
                                class='small'
                                v-text='band.description'
                            />
                        </div>
                    </div>
                </div>
                <div class='scale mt-2'>
                    <span
                        v-for='n in SCALE'
                        :key='n'
                        class='scale-cell'
                    >
                        <i
                            :style='`background-color: ${levelOf(n).colour}; color: ${levelOf(n).text}`'
                            v-text='n'
                        />{{ levelOf(n).name }}
                    </span>
                </div>
            </template>

            <!-- What can slide, where and how likely -->
            <template v-if='forecast.problems.length'>
                <div class='section-title'>
                    Avalanche problems
                </div>
                <div
                    v-for='(problem, i) in forecast.problems'
                    :key='i'
                    class='problem'
                >
                    <AspectRose
                        :problem='problem'
                        :colours='roseColours'
                    />
                    <div class='problem-body'>
                        <div class='d-flex align-items-baseline flex-wrap gap-2'>
                            <strong
                                class='fs-4'
                                v-text='problem.character ?? "Avalanche problem"'
                            />
                            <span
                                v-if='problem.priority'
                                class='badge bg-secondary-lt'
                                v-text='problem.priority'
                            />
                        </div>
                        <div
                            v-if='trendOf(problem)'
                            class='small d-inline-flex align-items-center gap-1'
                            :class='trendOf(problem)?.class'
                        >
                            <component
                                :is='trendOf(problem)?.icon'
                                :size='16'
                                stroke='2'
                            />
                            {{ trendOf(problem)?.name }}
                        </div>
                        <div class='meters small text-secondary'>
                            <span v-if='problem.likelihood !== undefined'>
                                Likelihood
                                <span
                                    class='pips'
                                    role='img'
                                    :aria-label='`${problem.likelihood} of ${PIPS}`'
                                >
                                    <span
                                        v-for='n in PIPS'
                                        :key='n'
                                        class='pip'
                                        :class='{ on: n <= problem.likelihood }'
                                    />
                                </span>
                            </span>
                            <span v-if='problem.size !== undefined'>
                                Size
                                <span
                                    class='pips'
                                    role='img'
                                    :aria-label='`${Math.ceil(problem.size)} of ${PIPS}`'
                                >
                                    <span
                                        v-for='n in PIPS'
                                        :key='n'
                                        class='pip'
                                        :class='{ on: n <= Math.ceil(problem.size) }'
                                    />
                                </span>
                            </span>
                            <span v-text='problem.allDay ? "All day" : formatHours(problem.start, problem.end)' />
                        </div>
                    </div>
                    <p
                        v-if='problem.text'
                        class='problem-text text-pre'
                        v-text='problem.text'
                    />
                </div>
            </template>

            <!-- How far to trust it -->
            <div
                v-if='forecast.confidence'
                class='confidence mt-3'
            >
                <div class='d-flex align-items-center gap-2'>
                    <strong>Confidence: {{ forecast.confidence }}</strong>
                    <span
                        class='conf-seg ms-auto'
                        role='img'
                        :aria-label='`${confidenceStep} of 3`'
                    >
                        <i
                            v-for='n in 3'
                            :key='n'
                            :class='{ on: n <= confidenceStep }'
                        />
                    </span>
                </div>
                <ul
                    v-if='forecast.reasons.length'
                    class='small mb-0 mt-1'
                >
                    <li
                        v-for='reason in forecast.reasons'
                        :key='reason'
                        v-text='reason'
                    />
                </ul>
            </div>

            <!-- Activity, snowpack, weather -->
            <template v-if='forecast.info.length'>
                <div class='section-title'>
                    Conditions
                </div>
                <details
                    v-for='(item, i) in forecast.info'
                    :key='item.title'
                    class='acc'
                    :open='i === 0'
                >
                    <summary>
                        <span v-text='item.title' />
                        <IconChevronDown
                            :size='18'
                            class='chev'
                        />
                    </summary>
                    <div
                        class='acc-body small text-pre'
                        v-text='item.text'
                    />
                </details>
            </template>

            <div class='small text-secondary d-flex flex-wrap justify-content-between gap-2 mt-3'>
                <span>Source: NZ Avalanche Advisory</span>
                <a
                    v-if='forecast.url'
                    :href='forecast.url'
                    target='_blank'
                    rel='noopener noreferrer'
                    class='d-inline-flex align-items-center gap-1'
                >
                    Open the full forecast
                    <IconExternalLink :size='14' />
                </a>
            </div>
        </template>
    </div>
</template>

<script setup lang='ts'>
import { computed, onBeforeUnmount, ref } from 'vue';
import type { Component } from 'vue';
import { TablerInlineAlert } from '@tak-ps/vue-tabler';
import { IconArrowDown, IconArrowUp, IconChevronDown, IconExternalLink, IconMinus } from '@tabler/icons-vue';
import AspectRose from './AspectRose.vue';
import BandRidge from './BandRidge.vue';
import LevelBadge from './LevelBadge.vue';
import { SUPPORTED_VERSION } from './constants.ts';
import { formatHours, formatLimits, formatWhen, relative } from './format.ts';
import { SCALE, isClosed, levelOf, overall } from './levels.ts';
import { isUnsupported, parseAvalanche } from './parse.ts';
import type { Forecast, Problem } from './parse.ts';

/** How many steps the likelihood and the size are drawn on. The forecasts give a number, and the scale is not in the data */
const PIPS = 5;

const props = defineProps<{
    /** The marker the page shows, as the host hands it to a tab */
    feature: { id: string; properties: Record<string, unknown> };
}>();

// "22 hours ago" and whether the forecast has expired follow the clock, so a tab that is open for an hour stays right
const now = ref(Date.now());
const timer = setInterval(() => { now.value = Date.now(); }, 60 * 1000);
onBeforeUnmount(() => clearInterval(timer));

const result = computed(() => parseAvalanche(props.feature.properties));

// The template reaches `forecast` only where `result` is a forecast. An empty one keeps the types and the checks simple
const EMPTY: Forecast = { regionId: 0, region: '', level: 0, expired: false, bands: [], problems: [], reasons: [], info: [] };
const forecast = computed<Forecast>(() => {
    const current = result.value;
    return current && !isUnsupported(current) ? current.forecast : EMPTY;
});

const closed = computed(() => isClosed(forecast.value.bands));
const ratings = computed(() => forecast.value.bands.map((band) => band.rating));

/** The ETL says when it ran, the clock says when it is now: the forecast has expired when either says so */
const isExpired = computed(() => {
    const { expired, expires } = forecast.value;
    return expired || (expires !== undefined && expires <= now.value);
});

const validity = computed(() => {
    // A forecasting centre that has closed has no forecast that is valid for a time
    if (closed.value) return '';
    const hours = forecast.value.validHours;
    return hours ? `${hours} h forecast` : '';
});

/** The rings of a rose take the colours of the bands they stand for: the High Alpine band on the outside, the Alpine inside */
const roseColours = computed(() => ({
    highAlpine: levelOf(forecast.value.bands[0]?.rating ?? 0).colour,
    alpine: levelOf(forecast.value.bands[1]?.rating ?? 0).colour,
}));

const confidenceStep = computed(() => ({ Low: 1, Moderate: 2, High: 3 } as Record<string, number>)[forecast.value.confidence ?? ''] ?? 0);

function trendOf(problem: Problem): { name: string; icon: Component; class: string } | undefined {
    switch (problem.trend) {
        case 'Increasing': return { name: 'Increasing', icon: IconArrowUp, class: 'text-red' };
        case 'Decreasing': return { name: 'Decreasing', icon: IconArrowDown, class: 'text-green' };
        case 'NoChange': return { name: 'No change', icon: IconMinus, class: 'text-secondary' };
        default: return undefined;
    }
}
</script>

<style scoped>
.text-pre {
    white-space: pre-line;
}
.section-title {
    margin: 1rem 0 0.5rem;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--tblr-secondary, #8c9bb0);
}
.notice,
.confidence {
    padding: 0.6rem 0.75rem;
    border-left: 3px solid var(--tblr-blue, #4299e1);
    border-radius: 6px;
    background: var(--tblr-bg-surface-secondary, rgba(66, 153, 225, 0.1));
}
.notice {
    border-left-color: #8d949c;
}
.bands {
    padding: 0 0.6rem;
    border-radius: 8px;
    background: var(--tblr-bg-surface-secondary, rgba(255, 255, 255, 0.04));
}
.band {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.6rem 0;
    border-bottom: 1px solid var(--tblr-border-color, #2b3a4e);
}
.band:last-child {
    border-bottom: 0;
}
.band-main {
    flex: 1;
    min-width: 0;
}
.scale {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.6rem;
    font-size: 10.5px;
    color: var(--tblr-secondary, #8c9bb0);
}
.scale-cell {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
.scale-cell i {
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border-radius: 3px;
    font-size: 10px;
    font-style: normal;
    font-weight: 700;
}
.problem {
    display: grid;
    grid-template-columns: 96px 1fr;
    gap: 4px 12px;
    padding: 0.6rem 0;
    border-bottom: 1px solid var(--tblr-border-color, #2b3a4e);
}
.problem:last-of-type {
    border-bottom: 0;
}
.problem-body {
    display: flex;
    flex-direction: column;
    gap: 6px;
    justify-content: center;
    min-width: 0;
}
.problem-text {
    grid-column: 1 / -1;
    margin: 2px 0 0;
    font-size: 13px;
}
.meters {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: center;
}
.pips {
    display: inline-flex;
    gap: 2px;
    margin-left: 4px;
    vertical-align: middle;
}
.pip {
    display: inline-block;
    width: 9px;
    height: 9px;
    border: 1px solid var(--tblr-blue, #4299e1);
    border-radius: 2px;
}
.pip.on {
    background: var(--tblr-blue, #4299e1);
}
.conf-seg i {
    display: inline-block;
    width: 22px;
    height: 8px;
    margin-left: 3px;
    border-radius: 2px;
    background: rgba(128, 140, 160, 0.3);
}
.conf-seg i.on {
    background: var(--tblr-blue, #4299e1);
}
.confidence ul {
    padding-left: 1.1rem;
}
.acc {
    padding: 0.55rem 0;
    border-top: 1px solid var(--tblr-border-color, #2b3a4e);
}
.acc:last-of-type {
    border-bottom: 1px solid var(--tblr-border-color, #2b3a4e);
}
.acc summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 600;
    cursor: pointer;
    list-style: none;
}
.acc summary::-webkit-details-marker {
    display: none;
}
.acc[open] .chev {
    transform: rotate(180deg);
}
.acc-body {
    margin-top: 0.4rem;
}
/* On a touch screen the row of a section is at least as high as Apple and Google ask a target to be */
@media (pointer: coarse) {
    .acc summary {
        min-height: 44px;
    }
    .avalanche-tab .small,
    .avalanche-tab small {
        font-size: 14px;
    }
}
</style>
