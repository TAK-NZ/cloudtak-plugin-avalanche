import type { Band, Forecast } from './parse.ts';

export interface Level {
    name: string;
    /** The background of a badge, and the colour of a band of the ridge */
    colour: string;
    /** The colour of the text on that background */
    text: string;
}

/** The colours etl-avalanche gives the region polygon and the marker of each level, so the tab and the map agree */
const LEVELS: Record<number, Level> = {
    5: { name: 'Extreme', colour: '#000000', text: '#ffffff' },
    4: { name: 'High', colour: '#ef2b2f', text: '#ffffff' },
    3: { name: 'Considerable', colour: '#f8972c', text: '#111111' },
    2: { name: 'Moderate', colour: '#fff41f', text: '#111111' },
    1: { name: 'Low', colour: '#54bb51', text: '#111111' },
    0: { name: 'No rating', colour: '#8d949c', text: '#ffffff' },
    [-2]: { name: 'Insufficient snow', colour: '#8d949c', text: '#ffffff' },
    [-3]: { name: 'No forecast', colour: '#8d949c', text: '#ffffff' },
};

const UNKNOWN: Level = { name: 'No rating', colour: '#8d949c', text: '#ffffff' };

/** The danger scale of the forecast, from Low to Extreme */
export const SCALE: readonly number[] = [1, 2, 3, 4, 5];

export function levelOf(rating: number): Level {
    return LEVELS[rating] ?? UNKNOWN;
}

/** `4 High`. Only a rating of 1 to 5 has a number */
export function ratingLabel(rating: number): string {
    return rating >= 1 && rating <= 5 ? `${rating} ${levelOf(rating).name}` : levelOf(rating).name;
}

/** Whether a forecasting service has stopped forecasting a region, as at the end of a season */
export function isClosed(bands: Band[]): boolean {
    return bands.length > 0 && bands.every((band) => band.rating === -3);
}

/** The rating that stands for the region as a whole: its level, or why it has none */
export function overall(forecast: Forecast): number {
    if (forecast.level > 0) return forecast.level;
    if (isClosed(forecast.bands)) return -3;
    if (forecast.bands.some((band) => band.rating === -2)) return -2;
    return 0;
}
