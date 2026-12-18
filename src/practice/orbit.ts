function knot() {
  const point = (a: number, b: number) => {
    const cx = Math.sin(a) + 2 * Math.sin(2 * a),
      cy = Math.cos(a) - 2 * Math.cos(2 * a),
      cz = -Math.sin(3 * a);
    const dx = Math.cos(a) + 4 * Math.cos(2 * a),
      dy = -Math.sin(a) + 4 * Math.sin(2 * a);
    const len = Math.hypot(dx, dy);
    return [
      300 + 34 * (cx + (0.52 * Math.sin(b) * dy) / len),
      190 + 27 * (cy - (0.52 * Math.sin(b) * dx) / len) + 12 * (cz + 0.52 * Math.cos(b)),
      cz + 0.52 * Math.cos(b),
    ];
  };
  const bands: [number, string][] = [];
  const period = 2 * Math.PI;
  for (let i = 0; i < 138; i++) {
    const pts = Array.from({ length: 14 }, (_, k) => point((period * i) / 138, (period * k) / 14));
    const next = Array.from({ length: 14 }, (_, k) =>
      point((period * (i + 1)) / 138, (period * k) / 14),
    );
    const xy = (p: number[]) =>
      p
        .slice(0, 2)
        .map((x) => x.toFixed(1))
        .join(",");
    let surface = "";
    for (let k = 0; k < 14; k++) {
      const j = (k + 1) % 14;
      surface +=
        '<path d="M' +
        [pts[k], next[k], next[j], pts[j]].map(xy).join("L") +
        'Z" fill="var(--surface)" stroke="currentColor" stroke-width=".64" stroke-opacity="' +
        (0.38 + 0.18 * (pts[k][2] + 1.5)).toFixed(2) +
        '"/>';
    }
    bands.push([pts[0][2], surface]);
  }
  return bands
    .sort((a, b) => a[0] - b[0])
    .map((b) => b[1])
    .join("");
}
export function orbitDiagram() {
  const weave = knot();
  const rx = 236,
    ry = 131;
  const orbit = `cx="300" cy="183" rx="${rx}" ry="${ry}"`;
  // The tangent (-rx sin θ, ry cos θ) points clockwise in SVG coordinates.
  const arrows = [-30, 90, 210]
    .map((degrees) => {
      const theta = (degrees * Math.PI) / 180;
      const x = rx * Math.cos(theta),
        y = ry * Math.sin(theta);
      const angle = (Math.atan2(ry * Math.cos(theta), -rx * Math.sin(theta)) * 180) / Math.PI;
      return `<path transform="translate(${300 + x} ${183 + y}) rotate(${angle})" d="M-14 -7 0 0 -14 7"/>`;
    })
    .join("");
  return `<svg viewBox="0 0 600 368" aria-hidden="true" fill="none">
 <g stroke="currentColor" opacity=".23" stroke-width=".8"><ellipse cx="300" cy="183" rx="255" ry="147" stroke-dasharray="3 5"/><ellipse cx="300" cy="183" rx="220" ry="120"/><path d="M15 183H585M300 11V355M65 56 535 310M65 310 535 56" stroke-dasharray="2 7"/></g>
 <ellipse ${orbit} stroke="currentColor" stroke-width="1.4" opacity=".68"/>
 <ellipse ${orbit} class="flow" pathLength="300" stroke="var(--accent)" stroke-dasharray="8 92" stroke-width="4" stroke-linecap="round"/>
 <g class="orbit-arrows" stroke="var(--accent)" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6">${arrows}</g>
 <g>${weave}</g></svg>`;
}
