const drawings: Record<string, string> = {
  "verify-checks":
    '<path d="M7 11h50v42H7zM7 22h50M14 16h1m6 0h1m6 0h1M16 31l6 6-6 6m12 0h6M38 36l5 5 8-10"/>',
  pot: `<path d="M13 30h38M16 35h32l-3 13q-1 4-6 4H25q-5 0-6-4zM17 39h-5m35 0h5M26 30v-4h12v4M21 21c5-5-4-5 1-10m10 10c5-5-4-5 1-10m10 10c5-5-4-5 1-10"/><path fill="currentColor" opacity=".32" d="M19 42h26l-2 8H21z"/>`,
  phone: `<rect x="19" y="8" width="26" height="48" rx="5"/><path d="M29 13h6M30 51h4M9 32h5m36 0h5M12 23l4 2m32 14 4 2M12 41l4-2m32-14 4-2"/><path d="m35 20-11 14h7l-2 10 11-15h-7z" fill="currentColor"/>`,
  window: `<rect x="9" y="11" width="46" height="40" rx="4"/><path d="M9 22h46M15 16h1m5 0h1m5 0h1M23 22v29M15 30h2m-2 6h2"/><rect x="29" y="29" width="19" height="12" rx="2" opacity=".55" fill="currentColor"/><path d="m36 35 6 21 4-8 8-3z" fill="var(--tile-bg)"/>`,
  calendar: `<rect x="9" y="12" width="42" height="38" rx="4"/><path d="M9 23h42M20 9v7m20-7v7M16 30h4m5 0h4m5 0h4m-22 8h4m5 0h4"/><path d="m44 44 5-5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7 0m4-4-5 5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 0" stroke-width="3" fill="none"/>`,
  book: `<path d="M9 17q12-4 23 4 11-8 23-4v32q-11-5-23 3-12-8-23-3zM32 21v31M15 25l11 2m-11 5 11 2m-11 5 7 1m16-13 11-2m-11 9 11-2m-11 9 8-2"/><path d="M9 17q12-4 23 4v31q-12-8-23-3z" fill="currentColor" opacity=".22"/>`,
  "search-page": `<path d="M26 51H14V10h31v12M21 18h16m-16 7h8M47 46l9 9"/><circle cx="38" cy="37" r="14"/><path d="m31 37 5 5 9-10" stroke-width="3"/>`,
  baselines: `<path d="m12 21 20-11 20 11-20 11zM12 32l20 11 20-11M12 43l20 11 20-11"/>`,
  "migration-lab": `<path d="M24 10h16m-12 0v16L12 50q-2 5 4 5h32q6 0 4-5L36 26V10M22 36h20m-14 9h1m8 3h1"/>`,
  output: `<rect x="7" y="11" width="50" height="42" rx="5"/><path d="M17 24l8 8-8 8m14 0h13"/>`,
  "failure-tests": `<path d="M32 9 11 17v13q0 16 21 26 21-10 21-26V17zM22 31l7 7 13-14"/>`,
  deployment: `<path d="M15 46C0 35 12 21 21 23 26 5 50 9 49 28 60 29 62 46 48 47M32 54V27M22 37l10-10 10 10"/>`,
  parity: `<rect x="7" y="12" width="41" height="32" rx="3"/><path d="M25 44v7m-9 0h15"/><rect x="37" y="26" width="19" height="29" rx="3" fill="var(--paper)"/><path d="M45 49h3"/>`,
  plumbline: `<path d="M8 10h48M32 10v10m-4 4v-4h8v4M19 32l13-9 13 9-13 24zM19 32h26M32 32v24M7 56h50" />`,
};
export function glyph(id: string, tool = false) {
  return `<svg aria-hidden="true" class="etch" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="${tool ? 3.3 : 2.2}" stroke-linecap="round" stroke-linejoin="round">${drawings[id] ?? drawings["book"]}</svg>`;
}
