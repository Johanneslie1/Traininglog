/**
 * Read theme CSS variables at runtime so charts/canvas colors follow light/dark.
 */

const FALLBACKS = {
  chart: [
    '#54acbf',
    '#6bb8c9',
    '#9aa7b5',
    '#10b981',
    '#f59e0b',
    '#7bd4e0',
    '#8b5cf6',
    '#ef4444',
  ],
  intensity: {
    rest: '#1f262e',
    light: '#2a333d',
    moderate: '#3a91a8',
    high: '#54acbf',
    veryHigh: '#6bb8c9',
  },
} as const;

export function readCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback;
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

export function getChartPalette(): string[] {
  return [1, 2, 3, 4, 5, 6, 7, 8].map((index) =>
    readCssVar(`--color-chart-${index}`, FALLBACKS.chart[index - 1])
  );
}

export function getIntensityColors() {
  return {
    rest: readCssVar('--color-intensity-rest', FALLBACKS.intensity.rest),
    light: readCssVar('--color-intensity-light', FALLBACKS.intensity.light),
    moderate: readCssVar('--color-intensity-moderate', FALLBACKS.intensity.moderate),
    high: readCssVar('--color-intensity-high', FALLBACKS.intensity.high),
    veryHigh: readCssVar('--color-intensity-very-high', FALLBACKS.intensity.veryHigh),
  };
}
