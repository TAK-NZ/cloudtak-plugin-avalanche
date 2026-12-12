import { ELEMENT, FORECAST_SITE, SUPPORTED_VERSION } from './constants.ts';

export type Aspect = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

/** The compass directions in the order round the rose, from the north */
export const ASPECTS: readonly Aspect[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

/** One elevation band. A rating is 1 to 5, 0 for no rating, -2 for insufficient snow and -3 for a forecasting centre that is closed */
export interface Band {
    /** `High Alpine`, `Alpine` or `Sub Alpine`. Not given when a region has another number of bands */
    name?: string;
    rating: number;
    /** The limits in metres. The highest band has only a `min`, the lowest only a `max` */
    min?: number;
    max?: number;
    description?: string;
}

export type Trend = 'Increasing' | 'Decreasing' | 'NoChange';

export interface Problem {
    /** Primary, Secondary or Tertiary */
    priority?: string;
    character?: string;
    trend?: Trend;
    likelihood?: number;
    size?: number;
    allDay: boolean;
    /** `HH:MM`, for a problem that is not there all day */
    start?: string;
    end?: string;
    aspectsHighAlpine: Aspect[];
    aspectsAlpine: Aspect[];
    text?: string;
}

export interface Forecast {
    regionId: number;
    region: string;
    /** The highest rating, 0 when there is none */
    level: number;
    /** Milliseconds since the epoch */
    issued?: number;
    expires?: number;
    expired: boolean;
    validHours?: number;
    confidence?: string;
    /** A link to the forecast on the website of the forecasting service. Never any other site */
    url?: string;
    summary?: string;
    /** From the highest band down */
    bands: Band[];
    problems: Problem[];
    reasons: string[];
    info: Array<{ title: string; text: string }>;
}

export type AvalancheResult = { forecast: Forecast } | { unsupportedVersion: string };

type Node = Record<string, unknown>;

function isNode(value: unknown): value is Node {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The attribute of an element in the shape the API carries a detail element in: `{ _attributes: { name: value } }` */
function attribute(element: unknown, name: string): unknown {
    if (!isNode(element) || !isNode(element._attributes)) return undefined;
    return element._attributes[name];
}

/** XML has no numbers, so a value read back from a CoT is a string. A missing or malformed one is undefined, never NaN */
function number(value: unknown): number | undefined {
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
    if (typeof value !== 'string' || value.trim() === '') return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
}

function text(value: unknown): string | undefined {
    if (typeof value === 'string') return value.length ? value : undefined;
    if (typeof value === 'number') return String(value);
    return undefined;
}

function bool(value: unknown): boolean | undefined {
    if (typeof value === 'boolean') return value;
    if (value === 'true') return true;
    if (value === 'false') return false;
    return undefined;
}

function time(value: unknown): number | undefined {
    const raw = text(value);
    if (!raw) return undefined;
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
}

/** The text of an element, as the API carries it: `{ _text: '...' }` */
function content(element: unknown): string | undefined {
    return isNode(element) ? text(element._text) : undefined;
}

/** A detail element that repeats is a list when there are several and a single object when there is one */
function list(value: unknown): unknown[] {
    if (Array.isArray(value)) return value;
    return value === undefined ? [] : [value];
}

function aspects(value: unknown): Aspect[] {
    const raw = text(value);
    if (!raw) return [];
    const named = raw.split(',').map((a) => a.trim());
    return ASPECTS.filter((aspect) => named.includes(aspect));
}

function trend(value: unknown): Trend | undefined {
    const raw = text(value);
    return raw === 'Increasing' || raw === 'Decreasing' || raw === 'NoChange' ? raw : undefined;
}

/** A link to the forecast. A CoT is data from outside, so only the forecast service's own site is offered */
function link(value: unknown): string | undefined {
    const raw = text(value);
    return raw && FORECAST_SITE.test(raw) ? raw : undefined;
}

/** Whether a marker is a region this plugin can show a tab for. Cheap, as it runs for every marker that is opened */
export function hasAvalanche(properties: Record<string, unknown>): boolean {
    const extensions = properties.extensions;
    return isNode(extensions) && isNode(extensions[ELEMENT]);
}

/**
 * Read the forecast of a region from the marker's properties
 *
 * Returns undefined for a marker that is not a region. A band, problem or section that is missing what it needs is left out,
 * so one malformed part does not hide the others.
 */
export function parseAvalanche(properties: Record<string, unknown>): AvalancheResult | undefined {
    if (!hasAvalanche(properties)) return undefined;
    const element = (properties.extensions as Node)[ELEMENT] as Node;
    const version = text(attribute(element, 'version')) ?? '';
    if (version !== SUPPORTED_VERSION) return { unsupportedVersion: version || 'unknown' };

    const bands: Band[] = [];
    for (const raw of list(element.band)) {
        const rating = number(attribute(raw, 'rating'));
        if (rating === undefined) continue;
        bands.push({
            name: text(attribute(raw, 'name')),
            rating,
            min: number(attribute(raw, 'min')),
            max: number(attribute(raw, 'max')),
            description: text(attribute(raw, 'description')),
        });
    }

    const problems: Problem[] = list(element.problem).filter(isNode).map((raw) => ({
        priority: text(attribute(raw, 'priority')),
        character: text(attribute(raw, 'character')),
        trend: trend(attribute(raw, 'trend')),
        likelihood: number(attribute(raw, 'likelihood')),
        size: number(attribute(raw, 'size')),
        allDay: bool(attribute(raw, 'allDay')) ?? false,
        start: text(attribute(raw, 'start')),
        end: text(attribute(raw, 'end')),
        aspectsHighAlpine: aspects(attribute(raw, 'aspectsHighAlpine')),
        aspectsAlpine: aspects(attribute(raw, 'aspectsAlpine')),
        text: content(raw),
    }));

    const info: Array<{ title: string; text: string }> = [];
    for (const raw of list(element.info)) {
        const title = text(attribute(raw, 'title'));
        const body = content(raw);
        if (title && body) info.push({ title, text: body });
    }

    return {
        forecast: {
            regionId: number(attribute(element, 'regionId')) ?? 0,
            region: text(attribute(element, 'region')) ?? '',
            level: number(attribute(element, 'level')) ?? 0,
            issued: time(attribute(element, 'issued')),
            expires: time(attribute(element, 'expires')),
            expired: bool(attribute(element, 'expired')) ?? false,
            validHours: number(attribute(element, 'validHours')),
            confidence: text(attribute(element, 'confidence')),
            url: link(attribute(element, 'url')),
            summary: content(element.summary),
            bands,
            problems,
            reasons: list(element.reason).map(content).filter((r): r is string => !!r),
            info,
        },
    };
}

export function isUnsupported(result: AvalancheResult): result is { unsupportedVersion: string } {
    return 'unsupportedVersion' in result;
}
