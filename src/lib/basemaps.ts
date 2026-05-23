export const BASEMAPS = {
  osm: {
    name: 'Street Map',
    label: '🗺️ Street',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org">OpenStreetMap</a>',
    maxZoom: 19,
  },
  satellite: {
    name: 'Satellite',
    label: '🛰️ Satellite',
    // Esri World Imagery — gratis, resolusi tinggi, bagus untuk area laut
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri &mdash; Source: Esri, DeLorme, USGS, NGA',
    maxZoom: 18,
  },
  terrain: {
    name: 'Terrain',
    label: '⛰️ Terrain',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
    maxZoom: 17,
  },
} as const;

// TypeScript type otomatis dari keys: 'osm' | 'satellite' | 'terrain'
export type BasemapKey = keyof typeof BASEMAPS;
export type BasemapConfig = (typeof BASEMAPS)[BasemapKey];