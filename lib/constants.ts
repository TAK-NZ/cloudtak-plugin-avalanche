/** The tab on a marker's page, and so its part of the URL: /cot/<uid>/avalanche */
export const TAB_KEY = 'avalanche';

/** The detail element etl-avalanche adds to the icon point and the polygon marker of a region, which the API carries as `properties.extensions.avalanche` */
export const ELEMENT = 'avalanche';

/** The version of the element this plugin reads */
export const SUPPORTED_VERSION = '1';

/** The links the tab offers are to the forecast's own website only, whatever a CoT says */
export const FORECAST_SITE = /^https:\/\/(www\.)?avalanche\.net\.nz\//;
