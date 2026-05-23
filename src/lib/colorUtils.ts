const DEPTH_GRADIENT = [
  { t: 0.00, r: 0.04, g: 0.05, b: 0.25 }, // sangat dalam — biru gelap tua
  { t: 0.20, r: 0.05, g: 0.15, b: 0.45 }, // dalam — biru tua
  { t: 0.40, r: 0.00, g: 0.40, b: 0.70 }, // medium — biru
  { t: 0.60, r: 0.00, g: 0.70, b: 0.80 }, // agak dangkal — cyan
  { t: 0.75, r: 0.20, g: 0.85, b: 0.75 }, // dangkal — teal/aqua
  { t: 0.90, r: 0.60, g: 0.95, b: 0.60 }, // sangat dangkal — hijau muda
  { t: 1.00, r: 1.00, g: 0.98, b: 0.80 }, // permukaan — kuning pucat
];

/**
 * Konversi nilai t [0-1] ke RGB berdasarkan gradient di atas
 */
export function elevationToColor(t: number): [number, number, number] {
  // Clamp ke [0, 1]
  const tc = Math.max(0, Math.min(1, t));

  // Cari dua stop yang mengapit nilai tc
  let lo = DEPTH_GRADIENT[0];
  let hi = DEPTH_GRADIENT[DEPTH_GRADIENT.length - 1];

  for (let i = 0; i < DEPTH_GRADIENT.length - 1; i++) {
    if (tc >= DEPTH_GRADIENT[i].t && tc <= DEPTH_GRADIENT[i + 1].t) {
      lo = DEPTH_GRADIENT[i];
      hi = DEPTH_GRADIENT[i + 1];
      break;
    }
  }

  // Linear interpolation antara dua stop
  const span = hi.t - lo.t || 1;
  const factor = (tc - lo.t) / span;
  const lerp = (a: number, b: number) => a + (b - a) * factor;

  return [lerp(lo.r, hi.r), lerp(lo.g, hi.g), lerp(lo.b, hi.b)];
}

/**
 * Normalisasi nilai Z ke rentang [0, 1] berdasarkan min/max dataset
 */
export function normalizeZ(z: number, minZ: number, maxZ: number): number {
  const range = maxZ - minZ;
  if (range === 0) return 0.5; // edge case: semua titik di ketinggian sama
  return (z - minZ) / range;
}