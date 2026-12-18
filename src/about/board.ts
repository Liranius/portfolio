// The three PCB layers use the same isometric projection. Generate the SVG once at build time.
export function drawBoard() {
  const center = 245;
  const face = (y: number) => `matrix(1 .45 -1 .45 ${center} ${y})`;
  const sections = { bus: "", layers: "", wires: "" };
  const range = (n: number, f: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => f(i)).join("");
  const four = (f: (i: number) => string) =>
    range(4, (i) => `<g transform="rotate(${90 * i})">${f(i)}</g>`);
  const slab = (s: number, y: number, h: number, fill: string, stroke: string) => {
    const x = center - s * 2,
      r = center + s * 2,
      front = y + s * 0.9;
    return `<path d="M${x} ${y}L245 ${front} ${r} ${y}v${h}L245 ${front + h} ${x} ${y + h}Z" fill="url(#side)" stroke="${stroke}" stroke-width=".9"/><path d="M245 ${front}v${h}" stroke="${stroke}"/><g transform="${face(y)}"><rect x="-${s}" y="-${s}" width="${2 * s}" height="${2 * s}" fill="${fill}" stroke="${stroke}" stroke-width="1.45"/></g>`;
  };
  const holes = (s: number) =>
    four(
      () =>
        `<circle cx="${s - 8}" cy="${s - 8}" r="3.4" fill="#091819" stroke="#82aead" stroke-width=".95"/><circle cx="${s - 8}" cy="${s - 8}" r="1.35" fill="#a9cac0"/>`,
    );
  const trace = (s: number, offset: number, bright: boolean) =>
    four((k) =>
      range(11, (i) => {
        const x = -36 + i * 7.2,
          dx = (i - 5) * 4.6,
          bend = 39 + ((i * 7 + offset + k * 5) % 13);
        const color = i % 5 === offset ? "#a6f6d9" : bright ? "#64b8a5" : "#437c78";
        const length = s - 7 - ((i + k) % 3) * 3;
        return `<path d="M${x} 30V${bend}l${dx} ${Math.abs(dx) * 0.67}V${length}" stroke="${color}" stroke-width=".88" opacity=".9"/><circle cx="${x + dx}" cy="${length}" r="1.55" fill="${color}"/>`;
      }),
    );
  const etched = (s: number) =>
    four(() =>
      range(
        12,
        (i) =>
          `<rect x="${-52 + i * 9}" y="${s - 5}" width="4.2" height="4.5" fill="#b5bda0" opacity=".78"/>`,
      ),
    );
  const chips = four(() =>
    range(3, (i) => {
      const x = -49 + i * 34;
      return `<g transform="translate(${x} 53)"><rect width="23" height="14" rx="1" fill="#0a141b" stroke="#59736f" stroke-width=".8"/>${range(
        5,
        (j) => `<path d="M${3 + j * 4} -3v3m0 14v3" stroke="#73a39b" stroke-width="1.6"/>`,
      )}<path d="M5 5h10M5 8h6" stroke="#405854" stroke-width="1.1"/></g>`;
    }),
  );
  sections.bus = `<g transform="${face(264)}">${four(() =>
    range(5, (i) => {
      const x = i * 8 - 19,
        shift = 32 - i * 5,
        y = 106 + i * 4;
      return `<path d="M${x} 65V${y}l${shift} ${shift}v${26 + i * 9}" stroke="#418b7c" stroke-opacity="${i === 3 ? 0.6 : 0.34}" stroke-width="1"/><circle cx="${x + shift}" cy="${y + shift + 26 + i * 9}" r="2" stroke="#417368"/>`;
    }),
  )}</g>`;
  const levels = [
    { y: 111, s: 76, h: 10 },
    { y: 179, s: 83, h: 10 },
    { y: 245, s: 90, h: 12 },
  ];
  for (const i of [2, 1, 0]) {
    const { y, s, h } = levels[i];
    const edge = i === 0 ? "#80ead2" : i === 1 ? "#5eb8b0" : "#4e918a";
    let draw = slab(s, y, h, i === 0 ? "url(#glass)" : "url(#pcb)", edge);
    draw += `<g transform="${face(y)}"><rect x="${4 - s}" y="${4 - s}" width="${2 * s - 8}" height="${2 * s - 8}" stroke="${edge}" stroke-width=".7" opacity=".56"/>${trace(s, i, !i)}${holes(s)}${i === 0 ? "" : chips + etched(s)}</g>`;
    for (const sign of [-1, 1]) {
      draw += range(20, (n) => {
        const x = (19 + n * 5.95) * (s / 76) * sign,
          t = y + s * 0.9 - Math.abs(x) * 0.45 + h * 0.31;
        return `<path d="M${245 + x} ${t}v${h * 0.42}" stroke="${n % 5 === 0 ? "#e5c391" : edge}" stroke-width="1.9" opacity="${n % 5 === 0 ? 1 : 0.48}"/>`;
      });
    }
    if (i > 0) {
      draw += `<g transform="${face(y - 3)}"><rect x="-39" y="-39" width="78" height="78" fill="#132c33" stroke="${edge}"/>${range(
        8,
        (k) => `<path d="M-34 ${-32 + k * 9}h68" stroke="#429286" opacity=".45"/>`,
      )}</g>`;
      for (const side of [-1, 1]) {
        for (const n of [0, 1, 2]) {
          const x = 245 + side * [0, s * 1.82, s * 0.89][n],
            bottom = y + (s * 2 - Math.abs(x - 245)) * 0.45 - 6;
          if (n === 0 && side === 1) continue;
          draw += `<path d="M${x} ${bottom}v-59" stroke="#84d2bf" stroke-width="1" stroke-dasharray="3 4" opacity=".65"/><circle cx="${x}" cy="${bottom}" r="1.9" fill="#85c9bb"/>`;
        }
      }
    } else {
      draw += slab(47, y - 6, 6, "#112c30", "#6fae9e");
      draw += `<g transform="${face(y - 6)}">${four(() =>
        range(13, (n) => `<path d="M${-36 + 6 * n} 41v5" stroke="#8fd7bc" stroke-width="2.65"/>`),
      )}</g>`;
      draw += slab(39, y - 14, 8, "url(#cap)", "#8beace");
      draw += `<g transform="${face(y - 14)}"><rect x="-35" y="-35" width="70" height="70" rx="2" stroke="#92efcb" stroke-opacity=".48"/><use href="#prompt" stroke="#65ffd7" filter="url(#bloom)"/><use href="#prompt" stroke="#bbffe9"/></g>`;
    }
    sections.layers += `<g data-layer="${i}" class="slice layer${i}">${draw}</g>`;
  }
  const leads = [
    [351, 98, 402, 441, 65],
    [383, 184, 416, 444, 172],
    [389, 270, 423, 442, 286],
  ];
  leads.forEach(([x, y, u, v, z], i) => {
    const d = `M${x} ${y}H${u}L${v} ${z}H478`;
    sections.wires += `<g data-layer="${i}" class="lead lead${i}"><path d="${d}" stroke="currentColor"/><circle cx="${x}" cy="${y}" r="4" fill="#111c23" stroke="currentColor"/><circle cx="${x}" cy="${y}" r="1.7" fill="currentColor"/><circle cx="478" cy="${z}" r="2" fill="currentColor"/></g>`;
  });
  return sections;
}
