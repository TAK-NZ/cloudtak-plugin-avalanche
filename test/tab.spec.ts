import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import type { PluginAPI } from '@tak-ps/cloudtak';
import high from './fixtures/region-7-high.json';
import closed from './fixtures/region-1-closed.json';
import AvalancheTab from '../lib/AvalancheTab.vue';
import plugin from '../index.ts';
import { ASPECTS } from '../lib/parse.ts';
import { RIDGE_CUTS, describeAspects, sectorPath } from '../lib/geometry.ts';

// Saturday 12 Dec 17:21 NZDT, the day after the forecast of the fixture was issued
const NOW = Date.parse('2026-12-12T04:21:18.303Z');

const feature = (fixture: { id: string; properties: unknown } = high) => ({ id: fixture.id, properties: structuredClone(fixture.properties) as Record<string, unknown> });
const element = (f: { properties: Record<string, unknown> }) => (f.properties.extensions as Record<string, { _attributes: Record<string, unknown>; [key: string]: unknown }>).avalanche;

describe('AvalancheTab', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(NOW);
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows the level, the summary, the bands, the problems, the confidence and the conditions', () => {
        const wrapper = mount(AvalancheTab, { props: { feature: feature() } });
        const text = wrapper.text();
        expect(text).toContain('4 High');
        expect(text).toContain('48 h forecast');
        expect(text).toContain('Heavy snow for the last 2 days on the divide');
        expect(text).toContain('(in 24 hours)');
        for (const name of ['High Alpine', 'Alpine', 'Sub Alpine']) expect(text).toContain(name);
        expect(text).toContain('Above 2000 m');
        expect(text).toContain('1500–2000 m');
        expect(text).toContain('Below 1500 m');
        expect(text).toContain('3 Considerable');
        expect(text).toContain('Insufficient snow');
        expect(text).toContain('Storm Slab');
        expect(text).toContain('Loose Wet');
        expect(text).toContain('Primary');
        expect(text).toContain('All day');
        expect(text).toContain('11:00–16:00');
        expect(text).toContain('Confidence: Low');
        expect(text).toContain('We are uncertain about forecast snowfall amounts.');
        expect(text).toContain('Recent Avalanche Activity');
        expect(text).toContain('Source: NZ Avalanche Advisory');
        expect(wrapper.findAll('.band')).toHaveLength(3);
        expect(wrapper.findAll('.problem')).toHaveLength(2);
        expect(wrapper.findAll('.aspect-rose')).toHaveLength(2);
    });

    it('draws each band with its own colour and one band lit on each ridge', () => {
        const wrapper = mount(AvalancheTab, { props: { feature: feature() } });
        const ridges = wrapper.findAll('svg.band-ridge');
        expect(ridges).toHaveLength(3);
        const litFill = (i: number) => ridges[i].findAll('rect').map((r) => r.attributes('fill'));
        expect(litFill(0)[0]).toBe('#ef2b2f');
        expect(litFill(1)[1]).toBe('#f8972c');
        expect(litFill(0)[1]).toBe('currentColor');
    });

    it('colours the sectors of the rose by the rating of the ring', () => {
        const wrapper = mount(AvalancheTab, { props: { feature: feature() } });
        const first = wrapper.findAll('.aspect-rose')[0];
        const fills = first.findAll('path').map((p) => p.attributes('fill'));
        // The first ring is the High Alpine band (4, red), all eight directions; the second is the Alpine (3, orange), five
        expect(fills.slice(0, 8).every((f) => f === '#ef2b2f')).toBe(true);
        expect(fills.slice(8).filter((f) => f === '#f8972c')).toHaveLength(5);
        expect(fills.slice(8).filter((f) => f === 'none')).toHaveLength(3);
    });

    it('has the section of conditions folded except the first, and no text rendered as html', () => {
        const wrapper = mount(AvalancheTab, { props: { feature: feature() } });
        const sections = wrapper.findAll('details.acc');
        expect(sections).toHaveLength(4);
        expect(sections.map((s) => s.attributes('open') !== undefined)).toEqual([true, false, false, false]);
        const p = feature();
        element(p).summary = { _attributes: {}, _text: '<img src=x onerror=alert(1)><b>bold</b>' };
        const out = mount(AvalancheTab, { props: { feature: p } });
        expect(out.find('img').exists()).toBe(false);
        expect(out.find('b').exists() && out.find('p.fw-bold b').exists()).toBe(false);
        expect(out.text()).toContain('<img src=x onerror=alert(1)>');
    });

    it('links to the forecast on the service site, opening outside the app', () => {
        const link = mount(AvalancheTab, { props: { feature: feature() } }).find('a');
        expect(link.attributes('href')).toBe('https://www.avalanche.net.nz/region/7');
        expect(link.attributes('target')).toBe('_blank');
        expect(link.attributes('rel')).toContain('noopener');
        const p = feature();
        element(p)._attributes.url = 'https://evil.example/';
        expect(mount(AvalancheTab, { props: { feature: p } }).find('a').exists()).toBe(false);
    });

    it('says when the forecast has expired, by the flag or by the clock', async () => {
        expect(mount(AvalancheTab, { props: { feature: feature() } }).text()).not.toContain('has expired');
        const flagged = feature();
        element(flagged)._attributes.expired = true;
        expect(mount(AvalancheTab, { props: { feature: flagged } }).text()).toContain('This forecast has expired');
        const wrapper = mount(AvalancheTab, { props: { feature: feature() } });
        await vi.advanceTimersByTimeAsync(3 * 24 * 3600 * 1000);
        expect(wrapper.text()).toContain('This forecast has expired');
        wrapper.unmount();
    });

    it('shows a closed centre as a notice, with no bands', () => {
        const wrapper = mount(AvalancheTab, { props: { feature: feature(closed) } });
        const text = wrapper.text();
        expect(text).toContain('No forecast');
        expect(text).toContain('The forecasting centre is closed for the season');
        expect(text).toContain('has ended for the 2026 season');
        expect(wrapper.findAll('.band')).toHaveLength(0);
        expect(text).not.toContain('Danger by elevation');
        expect(text).not.toContain('Avalanche problems');
        // The notice is the state, so no warning that the forecast has expired, and no time that it is valid for
        expect(text).toContain('Last forecast issued');
        expect(text).not.toContain('has expired');
        expect(text).not.toContain('Valid until');
        expect(text).not.toContain('h forecast');
    });

    it('draws a region with another number of bands without ridges', () => {
        const p = feature();
        const bands = element(p).band as unknown as unknown[];
        element(p).band = bands.slice(0, 2) as never;
        const wrapper = mount(AvalancheTab, { props: { feature: p } });
        expect(wrapper.findAll('.band')).toHaveLength(2);
        expect(wrapper.findAll('svg.band-ridge')).toHaveLength(0);
    });

    it('does not guess at a version it does not know', () => {
        const p = feature();
        element(p)._attributes.version = '9';
        const text = mount(AvalancheTab, { props: { feature: p } }).text();
        expect(text).toContain('Another forecast version');
        expect(text).toContain('version 9');
    });

    it('says so for a marker without a forecast', () => {
        expect(mount(AvalancheTab, { props: { feature: { id: 'x', properties: {} } } }).text()).toContain('no avalanche forecast');
    });
});

describe('geometry', () => {
    it('has a sector for each compass direction that stays inside its ring', () => {
        for (const aspect of ASPECTS) {
            const d = sectorPath(aspect, 12, 26);
            expect(d).toMatch(/^M[\d.]+,[\d.]+ A26,26 0 0 1 [\d.]+,[\d.]+ L[\d.]+,[\d.]+ A12,12 0 0 0 [\d.]+,[\d.]+ Z$/);
            expect(d).not.toMatch(/NaN/);
        }
    });

    it('cuts the ridge into three bands that cover it from top to bottom', () => {
        expect(RIDGE_CUTS[0][0]).toBe(0);
        expect(RIDGE_CUTS[2][1]).toBe(1);
        expect(RIDGE_CUTS[0][1]).toBe(RIDGE_CUTS[1][0]);
        expect(RIDGE_CUTS[1][1]).toBe(RIDGE_CUTS[2][0]);
    });

    it('describes aspects in words', () => {
        expect(describeAspects([])).toBe('none');
        expect(describeAspects(['n'])).toBe('north');
        expect(describeAspects(['n', 'ne', 'e'])).toBe('north, north-east and east');
    });
});

describe('plugin', () => {
    function fakeApi() {
        type Tab = { key: string; match?: (f: { id: string; properties: Record<string, unknown> }) => boolean; position?: string; default?: boolean };
        const tabs = new Map<string, Tab>();
        const cotTabs = {
            add: vi.fn((tab: Tab) => { tabs.set(tab.key, tab); }),
            remove: vi.fn((key: string) => { tabs.delete(key); }),
        };
        return { api: { cotTabs } as unknown as PluginAPI, tabs, cotTabs };
    }

    it('adds a tab in front, open by default, for regions only, and takes it away', async () => {
        const { api, tabs, cotTabs } = fakeApi();
        const instance = await plugin.install({} as never, api);
        await instance.enable();
        const tab = tabs.get('avalanche');
        expect(tab?.position).toBe('first');
        expect(tab?.default).toBe(true);
        expect(tab?.match?.(feature())).toBe(true);
        expect(tab?.match?.({ id: 'x', properties: {} })).toBe(false);
        await instance.disable();
        expect(cotTabs.remove).toHaveBeenCalledWith('avalanche');
        expect(tabs.size).toBe(0);
    });

    it('does nothing, and does not fail, on a CloudTAK without marker tabs', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const instance = await plugin.install({} as never, {} as PluginAPI);
        await expect(instance.enable()).resolves.toBeUndefined();
        await expect(instance.disable()).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });
});
