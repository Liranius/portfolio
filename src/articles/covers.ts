const repeat = (n: number, draw: (index: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join("");
// Axonometric drawing. Each block is painted from back to front.
export function blueprint() {
  const blocks = [];
  for (let z = 0; z < 3; z++)
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 3; x++) {
        if (x === 2 && y === 2 && z === 2) continue;
        const u = (x - y) * 26,
          v = (x + y - 2) * 14.8 - (z - 1) * 31;
        const explode = x === 2 && z === 2 ? 12 : 0;
        const lift = z === 2 && y === 1 && x === 1;
        const core = (z === 1 && x === 2 && y === 2) || lift;
        const dx = u + explode + (y === 2 && x === 0 && z === 1 ? -14 : 0);
        const dy = v - (lift ? 24 : explode);
        blocks.push(`<g transform="translate(${dx} ${dy})" stroke="${core ? "#dbfff0" : "#82ead6"}" stroke-width=".85" stroke-linejoin="round">
        <path fill="${core ? "#a4ffe2" : "url(#face-top)"}" d="M0-13 22 0 0 13 -22 0Z"/>
        <path fill="${core ? "#44deb0" : "#134455"}" d="M-22 0 0 13V38L-22 25Z"/>
        <path fill="${core ? "#21b699" : "#092837"}" d="M22 0 0 13V38L22 25Z"/>
        <path fill="url(#shading)" stroke="none" d="M22 0 0 13V38L22 25Z"/>
        <path fill="none" stroke-dasharray="1.5 3" opacity=".6" d="M0-13V12L22 25 M0 12L-22 25"/>
        ${core ? '<path fill="none" stroke="#165044" d="M-10 0 0-6 10 0 0 6Z"/>' : ""}
      </g>`);
      }
  return `<svg class="print" viewBox="0 0 320 252" aria-hidden="true" fill="none">
      <defs>
      <linearGradient id="face-top" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#126269"/><stop offset="1" stop-color="#29857d"/></linearGradient>
      <pattern id="shading" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path stroke="#8bffe5" opacity=".6" d="M0 0V4"/></pattern>
      <pattern id="mesh" width="52" height="30" patternUnits="userSpaceOnUse"><path stroke="#69efd9" opacity=".22" stroke-width=".5" d="M0 0 52 30M52 0 0 30M26 0V30"/></pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#mesh)"/>
      <g transform="translate(172 116)">
        <g stroke="#8ff6df" stroke-width=".7" opacity=".68">
          <path d="M-142 -82 130 75M-142 82 130-75 M0-125V137 M-142-12 85 119V-51 M-142 12 85-119 M-85-84V72L20 132 M120-92V100" stroke-dasharray="4 4"/>
          <path d="M-95-52 0-107 95-52 M-95-58V-46M95-58V-46M-6-110 5-104M-100-39V63M-105-42l10 6M-105 60l10 6"/>
          ${repeat(33, (i) => `<path d="M-100 ${3 * i - 36}h${i % 4 ? 2 : 5}"/>`)}
          <circle r="104" stroke-dasharray="1 4"/><circle r="108" stroke-dasharray="86 100 22 135"/>
          ${repeat(12, (i) => `<path transform="rotate(${30 * i})" d="M0-113v10"/>`)}
          ${[
            [0, -107],
            [-114, -66],
            [120, -70],
            [120, 70],
            [-85, 72],
            [85, 92],
            [0, 119],
            [-122, 14],
            [85, -51],
          ]
            .map(
              ([x, y]) =>
                `<path transform="translate(${x} ${y})" d="M-5 0H5M0-5V5" stroke-width="1.6"/>`,
            )
            .join("")}
        </g>
        <g class="ink-subject">${blocks.join("")}</g>
        <path d="M0 72 0 110 72 69V22" stroke="#c6fff6" stroke-dasharray="2 3" opacity=".68"/>
        <g stroke="#a6ffef" stroke-width="1.1"><circle cx="93" cy="-75" r="3"/><circle cx="-94" cy="83" r="3"/><path d="M-91 83H-65L-38 63 M73-55l18-18"/></g>
      </g>
    </svg>`;
}

// The same seed keeps both the print and its reflections stable across renders.
export function river() {
  let seed = 916;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const ridge = (points: number[][], color: string, detail: number) => {
    let edge = "",
      lines = "";
    for (let n = 1; n < points.length; n++) {
      const [a, b] = points[n - 1],
        [c, d] = points[n];
      for (let x = a; x < c; x += 1.5) {
        const y = b + ((d - b) * (x - a)) / (c - a) - rand() * detail;
        edge += `${Math.round(x)},${Math.round(y)} `;
        if (rand() > 0.52)
          lines += `M${Math.round(x)} ${Math.round(y)}l${-Math.ceil(15 * rand())} ${Math.ceil(rand() * 24)} `;
      }
    }
    return `<polygon points="${edge}322,252 0,252" fill="${color}"/><path d="${lines}" stroke="#ffdf91" opacity=".15" stroke-width=".6"/>`;
  };
  const banks = [
    ridge(
      [
        [0, 45],
        [74, 60],
        [115, 90],
        [133, 72],
        [151, 84],
        [180, 59],
        [204, 76],
        [222, 85],
        [242, 63],
        [265, 51],
        [282, 67],
        [307, 49],
        [322, 51],
      ],
      "#bc7250",
      3,
    ),
    ridge(
      [
        [0, 77],
        [95, 87],
        [119, 70],
        [165, 108],
        [192, 94],
        [211, 102],
        [226, 97],
        [257, 80],
        [276, 86],
        [303, 61],
        [322, 70],
      ],
      "#925044",
      4,
    ),
    ridge(
      [
        [0, 95],
        [122, 90],
        [152, 104],
        [177, 113],
        [209, 114],
        [251, 108],
        [301, 90],
        [322, 85],
      ],
      "#673e3d",
      3,
    ),
  ].join("");
  function pine(x: number, y: number, h: number) {
    return `<path fill="#172530" transform="translate(${x} ${y}) scale(${h / 30})" d="M0-30 -3-20 -1-21 -5-13 -2-14 -7-5 -4-6 -9 1H9L4-6 7-5 2-14 5-13 1-21 3-20Z"/>`;
  }
  return `<svg class="print" viewBox="0 0 320 252" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="dawn" x2="0" y2="1"><stop stop-color="#a34d3a"/><stop offset=".48" stop-color="#efa257"/><stop offset="1" stop-color="#ffcf79"/></linearGradient>
        <linearGradient id="reflection" x2=".28" y2="1"><stop stop-color="#ffde8f"/><stop offset=".48" stop-color="#ffb657"/><stop offset="1" stop-color="#ae5b43"/></linearGradient>
        <pattern id="grain" width="67" height="57" patternUnits="userSpaceOnUse">${repeat(165, () => `<circle cx="${Math.floor(67 * rand())}" cy="${Math.floor(57 * rand())}" r=".6" fill="#fff2b2" opacity=".18"/>`)}</pattern>
      </defs>
      <path fill="url(#dawn)" d="M0 0H320V130H0Z"/>
      <g class="ink-subject">
        <circle cx="208" cy="65" r="47" fill="#ffce71" opacity=".22"/>
        <circle cx="208" cy="65" r="36" fill="#ffe59a"/>
      </g>
      ${repeat(34, () => `<path d="M${Math.floor(300 * rand())} ${Math.floor(rand() * 83)}h${Math.floor(rand() * 73)}" stroke="#ffda8e" stroke-width="${rand() + 0.25}" opacity=".45"/>`)}
      ${banks}
      <path fill="url(#reflection)" d="M0 116H320V252H0Z"/>
      ${repeat(215, () => `<path d="M${Math.floor(68 + 250 * rand())} ${Math.floor(116 + 132 * rand())}h${1 + Math.floor(rand() * 31)}" stroke="${rand() > 0.5 ? "#fff0b0" : "#832f32"}" stroke-width="${rand() * 1.2 + 0.25}" opacity=".58"/>`)}
      <path fill="#48343a" d="M320 85 243 111 202 116H253Q277 118 220 122L171 130 320 141Z M0 54 150 110 188 117H0Z"/>
      <path fill="#352e37" d="M0 80 150 118 218 125 156 131 137 135C141 138 234 137 249 145L194 147 80 160H0Z"/>
      <path fill="#252937" d="M320 98 297 121 235 130 181 134C300 135 277 149 201 151L122 165Q277 157 320 173Z"/>
      <path fill="#242832" d="M0 99 120 139 199 144 123 150C21 183 278 156 256 188 243 204 177 194 139 215L0 252Z"/>
      <path fill="#182532" d="M320 131 250 151 212 155C368 158 349 193 244 209Q169 222 172 252H320Z"/>
      ${repeat(38, (i) => pine(260 + 1.79 * i, 156 - 0.36 * i, 3 + rand() * (i * 0.85)))}
      ${repeat(44, (i) => pine(98 + 1.9 * i, 190 - 0.29 * i, 4 + rand() * (44 - i)))}
      <path fill="#13202c" d="M0 116 172 184 213 190 104 201 0 252ZM320 168 289 204 254 219 186 252H320Z"/>
      ${repeat(27, (i) => pine(246 + 3 * i, 228 - i, 7 + rand() * i * 2.6))}
      <path fill="#16252d" d="M181 182q18 3 36-1l-6 5h-24zM199 183v-12l9 11z"/><path d="M198 169v14M189 189h18m-12 3h9" stroke="#152932"/>
      <path d="M233 39q4-1 6 3 3-5 8-5M247 49q3-1 5 2 2-4 6-4M225 48l4 2 4-4" fill="none" stroke="#3b2934" stroke-width="1.4"/>
      <path fill="url(#grain)" d="M0 0h320v252H0Z"/>
    </svg>`;
}

// Leave the work landing page free of illustration generation.
