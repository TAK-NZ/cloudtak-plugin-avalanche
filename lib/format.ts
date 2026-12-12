/** `Fri 11 Dec, 18:16`, in the time zone of the viewer unless one is given */
export function formatWhen(ms: number, timeZone?: string): string {
    const parts = new Intl.DateTimeFormat(undefined, {
        timeZone,
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(new Date(ms));
    const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
    return `${part('weekday')} ${part('day')} ${part('month')}, ${part('hour')}:${part('minute')}`;
}

function unit(value: number, name: string): string {
    return `${value} ${name}${value === 1 ? '' : 's'}`;
}

/** `22 hours ago`, or `in 1 day`. Floored, so a time does not jump to the next unit a few seconds before it gets there */
export function relative(target: number, now: number): string {
    const diff = target - now;
    const minutes = Math.floor(Math.abs(diff) / 60000);
    let label: string;
    if (minutes < 1) return 'just now';
    if (minutes < 60) label = unit(minutes, 'minute');
    else if (minutes < 48 * 60) label = unit(Math.floor(minutes / 60), 'hour');
    else label = unit(Math.floor(minutes / (24 * 60)), 'day');
    return diff < 0 ? `${label} ago` : `in ${label}`;
}

/** `10:00–16:00` */
export function formatHours(start: string | undefined, end: string | undefined): string {
    return start && end ? `${start}–${end}` : '';
}

/** `Above 2000 m`, `1500–2000 m` or `Below 1500 m` */
export function formatLimits(min: number | undefined, max: number | undefined): string {
    if (min !== undefined && max !== undefined) return `${min}–${max} m`;
    if (min !== undefined) return `Above ${min} m`;
    if (max !== undefined) return `Below ${max} m`;
    return '';
}
