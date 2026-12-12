import { describe, expect, it } from 'vitest';
import high from './fixtures/region-7-high.json';
import closed from './fixtures/region-1-closed.json';
import wet from './fixtures/region-1-wet.json';
import { hasAvalanche, isUnsupported, parseAvalanche } from '../lib/parse.ts';
import type { Forecast } from '../lib/parse.ts';
import { isClosed, levelOf, overall, ratingLabel } from '../lib/levels.ts';
import { formatHours, formatLimits, relative } from '../lib/format.ts';

const props = (feature: { properties: unknown }) => structuredClone(feature.properties) as Record<string, unknown>;
const element = (p: Record<string, unknown>) => (p.extensions as Record<string, Record<string, unknown>>).avalanche;

function forecastOf(p: Record<string, unknown>): Forecast {
    const result = parseAvalanche(p);
    if (!result || isUnsupported(result)) throw new Error('not a forecast');
    return result.forecast;
}

describe('hasAvalanche', () => {
    it('is true for a marker with the element, false for any other', () => {
        expect(hasAvalanche(props(high))).toBe(true);
        expect(hasAvalanche({})).toBe(false);
        expect(hasAvalanche({ extensions: {} })).toBe(false);
        expect(hasAvalanche({ extensions: { floodhub: { _attributes: { version: '1' } } } })).toBe(false);
        expect(hasAvalanche({ extensions: { avalanche: 'text' } })).toBe(false);
    });
});

describe('parseAvalanche', () => {
    it('reads the region and the times from the strings a CoT gives back', () => {
        const f = forecastOf(props(high));
        expect(f).toMatchObject({ regionId: 7, region: 'Aoraki/Mt Cook', level: 4, expired: false, validHours: 48, confidence: 'Low' });
        expect(f.issued).toBe(Date.parse('2026-12-11T05:16:36.000Z'));
        expect(f.expires).toBe(Date.parse('2026-12-13T05:16:36.000Z'));
        expect(f.url).toBe('https://www.avalanche.net.nz/region/7');
        expect(f.summary).toMatch(/^Heavy snow for the last 2 days/);
    });

    it('reads the bands from the highest down, with their limits', () => {
        const { bands } = forecastOf(props(high));
        expect(bands.map((b) => [b.name, b.rating, b.min, b.max])).toEqual([
            ['High Alpine', 4, 2000, undefined],
            ['Alpine', 3, 1500, 2000],
            ['Sub Alpine', -2, undefined, 1500],
        ]);
        expect(bands[0].description).toMatch(/^Very dangerous avalanche conditions/);
    });

    it('reads the problems with their aspects, rings and times', () => {
        const { problems } = forecastOf(props(high));
        expect(problems).toHaveLength(2);
        expect(problems[0]).toMatchObject({
            priority: 'Primary', character: 'Storm Slab', trend: 'Increasing', likelihood: 4, size: 2, allDay: true,
            aspectsAlpine: ['n', 'ne', 'e', 'se', 's'],
            aspectsHighAlpine: ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'],
        });
        expect(problems[0].start).toBeUndefined();
        expect(problems[0].text).toMatch(/^200cm of new snow/);
        expect(problems[1]).toMatchObject({ character: 'Loose Wet', allDay: false, start: '11:00', end: '16:00', aspectsAlpine: ['n', 'ne', 'w', 'nw'] });
    });

    it('reads the confidence reasons and the conditions with their titles', () => {
        const f = forecastOf(props(high));
        expect(f.reasons).toHaveLength(3);
        expect(f.info.map((i) => i.title)).toEqual(['Recent Avalanche Activity', 'Current Snowpack Conditions', 'Mountain Weather', 'Sliding Danger']);
        expect(f.info.every((i) => i.text.length > 0)).toBe(true);
    });

    it('reads a region whose centre has closed', () => {
        const f = forecastOf(props(closed));
        expect(f.bands.map((b) => b.rating)).toEqual([-3, -3, -3]);
        expect(f.problems).toEqual([]);
        expect(f.info).toEqual([]);
        expect(f.confidence).toBeUndefined();
        expect(f.summary).toMatch(/has ended for the 2026 season/);
        expect(isClosed(f.bands)).toBe(true);
        expect(overall(f)).toBe(-3);
    });

    it('reads a forecast with its html taken out by the ETL', () => {
        const f = forecastOf(props(wet));
        expect(f.problems.map((p) => p.character)).toEqual(['Loose Wet', 'Wind Slab']);
        expect(f.problems[1].aspectsHighAlpine).toEqual(['ne', 'e', 'se', 's']);
        expect(JSON.stringify(f)).not.toMatch(/&nbsp;|<p/);
    });

    it('reads a single problem, which XML gives back as an object and not a list', () => {
        const p = props(high);
        element(p).problem = (element(p).problem as unknown[])[0];
        expect(forecastOf(p).problems).toHaveLength(1);
    });

    it('reads one reason or one section as a list of one', () => {
        const p = props(high);
        element(p).reason = (element(p).reason as unknown[])[0];
        element(p).info = (element(p).info as unknown[])[0];
        const f = forecastOf(p);
        expect(f.reasons).toHaveLength(1);
        expect(f.info).toHaveLength(1);
    });

    it('leaves out a band with no rating, a section with no text and an aspect that is not on the compass', () => {
        const p = props(high);
        const bands = element(p).band as Array<{ _attributes: Record<string, unknown> }>;
        delete bands[1]._attributes.rating;
        (element(p).info as Array<{ _text?: string }>)[0]._text = undefined;
        (element(p).problem as Array<{ _attributes: Record<string, unknown> }>)[0]._attributes.aspectsAlpine = 'n,up,SE,s';
        const f = forecastOf(p);
        expect(f.bands).toHaveLength(2);
        expect(f.info).toHaveLength(3);
        expect(f.problems[0].aspectsAlpine).toEqual(['n', 's']);
    });

    it('does not trust a trend it does not know', () => {
        const p = props(high);
        (element(p).problem as Array<{ _attributes: Record<string, unknown> }>)[0]._attributes.trend = 'Exploding';
        expect(forecastOf(p).problems[0].trend).toBeUndefined();
    });

    it('offers a link to the forecast service only', () => {
        const p = props(high);
        for (const url of ['https://evil.example/region/7', 'http://www.avalanche.net.nz/region/7', 'https://avalanche.net.nz.evil.example/', 'javascript:alert(1)']) {
            (element(p)._attributes as Record<string, unknown>).url = url;
            expect(forecastOf(p).url, url).toBeUndefined();
        }
        (element(p)._attributes as Record<string, unknown>).url = 'https://avalanche.net.nz/region/7';
        expect(forecastOf(p).url).toBe('https://avalanche.net.nz/region/7');
    });

    it('says which version it cannot read', () => {
        const p = props(high);
        (element(p)._attributes as Record<string, unknown>).version = '2';
        const result = parseAvalanche(p);
        expect(result && isUnsupported(result) && result.unsupportedVersion).toBe('2');
        delete (element(p)._attributes as Record<string, unknown>).version;
        const unknown = parseAvalanche(p);
        expect(unknown && isUnsupported(unknown) && unknown.unsupportedVersion).toBe('unknown');
    });

    it('is undefined for a marker that is not a region', () => {
        expect(parseAvalanche({})).toBeUndefined();
    });
});

describe('levels', () => {
    it('names the ratings as the website does, with a number only for a rating of 1 to 5', () => {
        expect(ratingLabel(4)).toBe('4 High');
        expect(ratingLabel(3)).toBe('3 Considerable');
        expect(ratingLabel(-2)).toBe('Insufficient snow');
        expect(ratingLabel(-3)).toBe('No forecast');
        expect(ratingLabel(0)).toBe('No rating');
        expect(ratingLabel(99)).toBe('No rating');
    });

    it('uses the colours of the marker of each level', () => {
        expect(levelOf(4).colour).toBe('#ef2b2f');
        expect(levelOf(3).colour).toBe('#f8972c');
        expect(levelOf(1).colour).toBe('#54bb51');
    });

    it('tells why a region has no level', () => {
        const base = forecastOf(props(high));
        expect(overall(base)).toBe(4);
        expect(overall({ ...base, level: 0, bands: base.bands.map((b) => ({ ...b, rating: -2 })) })).toBe(-2);
        expect(overall({ ...base, level: 0, bands: base.bands.map((b) => ({ ...b, rating: 0 })) })).toBe(0);
        expect(isClosed([])).toBe(false);
    });
});

describe('format', () => {
    const NOW = Date.parse('2026-12-12T04:21:00Z');

    it('says how long ago and how long to go, floored', () => {
        expect(relative(NOW - 20 * 1000, NOW)).toBe('just now');
        expect(relative(NOW - 12 * 60 * 1000, NOW)).toBe('12 minutes ago');
        expect(relative(NOW - 61 * 60 * 1000, NOW)).toBe('1 hour ago');
        expect(relative(NOW - 22 * 3600 * 1000 - 59 * 60 * 1000, NOW)).toBe('22 hours ago');
        expect(relative(NOW + 47 * 3600 * 1000, NOW)).toBe('in 47 hours');
        expect(relative(NOW + 49 * 3600 * 1000, NOW)).toBe('in 2 days');
        expect(relative(NOW + 24 * 3600 * 1000 * 11, NOW)).toBe('in 11 days');
    });

    it('writes the limits of a band as the website does', () => {
        expect(formatLimits(2000, undefined)).toBe('Above 2000 m');
        expect(formatLimits(1500, 2000)).toBe('1500–2000 m');
        expect(formatLimits(undefined, 1500)).toBe('Below 1500 m');
        expect(formatLimits(undefined, undefined)).toBe('');
    });

    it('writes the hours of a problem', () => {
        expect(formatHours('11:00', '16:00')).toBe('11:00–16:00');
        expect(formatHours(undefined, '16:00')).toBe('');
    });
});
