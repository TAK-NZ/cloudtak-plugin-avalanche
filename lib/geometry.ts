import { ASPECTS } from './parse.ts';
import type { Aspect } from './parse.ts';

/** The rose is drawn on a 108 by 108 canvas, with its centre at 52,52 and room round it for the compass letters */
export const ROSE_CENTRE = 52;

export interface RoseRing {
    key: 'highAlpine' | 'alpine';
    /** The outer ring is the High Alpine band, the inner the Alpine */
    inner: number;
    outer: number;
}

export const ROSE_RINGS: readonly RoseRing[] = [
    { key: 'highAlpine', inner: 26, outer: 40 },
    { key: 'alpine', inner: 12, outer: 26 },
];

/** Degrees clockwise from the north, left a little apart from the next sector so that each can be told from the next */
const SECTOR_GAP = 1;

function point(radius: number, degrees: number): string {
    const radians = (degrees * Math.PI) / 180;
    return `${(ROSE_CENTRE + radius * Math.sin(radians)).toFixed(2)},${(ROSE_CENTRE - radius * Math.cos(radians)).toFixed(2)}`;
}

/** The path of one sector of a ring of the rose: the part between two radii that faces one compass direction */
export function sectorPath(aspect: Aspect, inner: number, outer: number): string {
    const centre = ASPECTS.indexOf(aspect) * 45;
    const from = centre - 22.5 + SECTOR_GAP;
    const to = centre + 22.5 - SECTOR_GAP;
    return `M${point(outer, from)} A${outer},${outer} 0 0 1 ${point(outer, to)} L${point(inner, to)} A${inner},${inner} 0 0 0 ${point(inner, from)} Z`;
}

/** The place of a compass letter, outside the outer ring */
export function letterPosition(degrees: number): { x: number; y: number } {
    const radians = (degrees * Math.PI) / 180;
    return { x: ROSE_CENTRE + 49 * Math.sin(radians), y: ROSE_CENTRE - 49 * Math.cos(radians) + 3.5 };
}

/** The ridge is drawn on a 124 by 96 canvas. Its three bands are cut at these heights, as fractions of it */
export const RIDGE_CUTS: ReadonlyArray<readonly [number, number]> = [[0, 0.36], [0.36, 0.66], [0.66, 1]];
export const RIDGE_OUTLINE = 'M2,94 L48,6 L66,36 L86,18 L122,94 Z';
export const RIDGE_WIDTH = 124;
export const RIDGE_HEIGHT = 96;

/** The aspects in words, for a screen reader: `north, north-east and east` */
export function describeAspects(aspects: readonly Aspect[]): string {
    const names: Record<Aspect, string> = {
        n: 'north', ne: 'north-east', e: 'east', se: 'south-east', s: 'south', sw: 'south-west', w: 'west', nw: 'north-west',
    };
    const words = aspects.map((a) => names[a]);
    if (words.length === 0) return 'none';
    if (words.length === 1) return words[0];
    return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
