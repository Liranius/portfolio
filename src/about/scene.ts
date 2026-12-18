// The game renders into a 16-colour, 160 × 120 frame. The CRT lens only affects
// presentation, so the track and car share the same coordinates for steering.
export const bend = (distance: number) => Math.sin(4 * Math.PI * distance + 0.65);
export function lapTime(elapsed: number) {
  const two = (n: number) => String(n).padStart(2, "0");
  const ticks = Math.round(elapsed * 100);
  return (
    two(Math.floor(ticks / 6000)) + ":" + two(Math.floor(ticks / 100) % 60) + "." + two(ticks % 100)
  );
}

export function createScene(view: HTMLCanvasElement, encore: HTMLCanvasElement) {
  const screen = view.getContext("2d", { alpha: false })!;
  const image = screen.createImageData(view.width, view.height);
  const pixels = new Uint32Array(image.data.buffer);
  const W = 160,
    H = 120;
  const field = new Uint8Array(W * H);
  const [
    ink,
    slate,
    asphalt,
    steel,
    white,
    red,
    ruby,
    yellow,
    blue,
    azure,
    ice,
    rock,
    fir,
    pine,
    grass,
    lime,
  ] = Array.from({ length: 16 }, (_, i) => i);
  const palette = [
    0x0b0d16, 0x303049, 0x73778a, 0xb3bdca, 0xfffef1, 0xff2b20, 0xa01229, 0xffdc35, 0x1857d8,
    0x469af7, 0x98dafa, 0x445fa1, 0x063d36, 0x078436, 0x52b928, 0x9add37,
  ];
  const colours = palette.flatMap((c) => [c >> 16, (c >> 8) & 255, c & 255, 255]);
  const lut = [1, 0.82].map(
    (brightness) =>
      new Uint32Array(
        new Uint8ClampedArray(colours.map((v, i) => (i % 4 === 3 ? v : v * brightness))).buffer,
      ),
  );

  // Bake the inverse barrel distortion and curved scanlines once per mount.
  const lens = new Uint16Array(pixels.length);
  const dim = W * H;
  for (let y = 0; y < view.height; y++) {
    const v = (y + 0.5) / 240 - 1;
    for (let x = 0; x < view.width; x++) {
      const u = (x + 0.5) / 320 - 1;
      const sx = 80 + 80 * u * (0.99 + 0.039 * u * u + 0.078 * v * v);
      const sy = 60 + 60 * v * (0.99 + 0.039 * v * v + 0.078 * u * u);
      const edge = (Math.abs(sx - 80) / 80) ** 13 + (Math.abs(sy - 60) / 60) ** 13;
      if (edge < 1)
        lens[y * 640 + x] = Math.floor(sx) + W * Math.floor(sy) + (sy % 1 > 0.74 ? dim : 0);
    }
  }
  const source = new Uint32Array(field.length * 2);
  function display() {
    for (let i = 0; i < field.length; i++) {
      source[i] = lut[0][field[i]];
      source[i + dim] = lut[1][field[i]];
    }
    source[0] = lut[0][ink];
    for (let i = 0; i < lens.length; i++) pixels[i] = source[lens[i]];
    screen.putImageData(image, 0, 0);
  }
  function bar(x: number, y: number, w: number, h: number, c: number) {
    const left = Math.max(0, Math.round(x)),
      right = Math.min(W, Math.round(x + w));
    if (right <= left) return;
    const end = Math.min(H, Math.round(y + h));
    for (let row = Math.max(0, Math.round(y)); row < end; row++)
      field.fill(c, row * W + left, row * W + right);
  }
  function ridge(colour: number, points: number[], offset = 0) {
    for (let i = 2; i < points.length; i += 2) {
      const x0 = points[i - 2],
        y0 = points[i - 1],
        x1 = points[i],
        y1 = points[i + 1];
      for (let x = x0; x < x1; x++)
        bar(x, offset + y0 + ((x - x0) * (y1 - y0)) / (x1 - x0), 1, H, colour);
    }
  }
  function sprite(
    rows: string[],
    key: Record<string, number>,
    center: number,
    base: number,
    height = rows.length,
  ) {
    const ratio = height / rows.length;
    const left = Math.round(center - (rows[0].length * ratio) / 2);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== ".")
          bar(left + x * ratio, base - height + y * ratio, ratio, ratio, key[row[x]]);
      }
    });
  }
  const tree = [
    ".......g.......",
    ".......g.......",
    "......ggf......",
    "......gff......",
    ".....ggfff.....",
    "....ggfffff....",
    "......gff......",
    ".....ggfff.....",
    "....ggfffff....",
    "...gggffffif...",
    "..ggffiiiiiii..",
    "......gff......",
    "....gggffff....",
    "...gggffffff...",
    "..gggffffffif..",
    ".gggffffffiiif.",
    "ggfffffffiiiiii",
    "....fiiiiii....",
    "......ii.......",
    "......ii.......",
  ];
  const foliage = { g: pine, f: fir, i: ink };
  function forest(x: number, y: number, h: number) {
    sprite(tree, foliage, x, y, Math.round(h));
  }
  const cloud = [
    "..........wwwww..........",
    "........wwwwwwwww........",
    "....wwwwwwwwwwwwww.......",
    "..wwwwwwwwwwwwwwwwwww....",
    ".wwwwwwwwwwwwwwwwwwwwwii.",
    "iiiiiiiwwwwwwwwiiiiiiiiii",
  ];
  function horizon() {
    field.fill(blue);
    bar(0, 19, W, 38, azure);
    for (let x = 0; x < W; x += 2) bar(x, 18, 1, 1, azure);
    for (const [x, y, h] of [
      [15, 20, 5],
      [41, 16, 4],
      [132, 17, 6],
      [155, 24, 5],
      [72, 26, 4],
    ])
      sprite(cloud, { w: white, i: ice }, x, y, h);
    // Stepped ridges, white snowfields and shaded faces all use the same palette.
    ridge(
      ice,
      [
        0, 33, 14, 24, 24, 32, 37, 27, 54, 39, 72, 28, 83, 31, 91, 26, 103, 33, 120, 22, 125, 26,
        134, 21, 151, 31, 160, 28,
      ],
      5,
    );
    ridge(
      white,
      [
        0, 38, 15, 32, 22, 34, 39, 19, 45, 23, 52, 17, 68, 31, 72, 30, 80, 34, 88, 25, 92, 27, 104,
        14, 112, 21, 115, 20, 122, 29, 127, 26, 138, 35, 151, 25, 160, 28,
      ],
      5,
    );
    ridge(
      ice,
      [
        0, 40, 21, 36, 34, 28, 36, 32, 45, 27, 47, 27, 49, 24, 50, 26, 52, 19, 60, 30, 64, 29, 72,
        34, 82, 35, 92, 30, 98, 30, 102, 24, 104, 17, 105, 23, 111, 29, 115, 21, 118, 29, 130, 32,
        138, 38, 151, 28, 160, 32,
      ],
      5,
    );
    ridge(
      rock,
      [
        0, 33, 8, 29, 23, 38, 28, 37, 37, 27, 39, 31, 43, 28, 44, 33, 51, 25, 56, 35, 61, 32, 72,
        40, 86, 34, 89, 29, 95, 36, 103, 26, 104, 30, 106, 29, 113, 36, 116, 30, 128, 40, 135, 34,
        138, 38, 151, 30, 160, 36,
      ],
      5,
    );
    ridge(
      fir,
      [0, 33, 13, 38, 28, 36, 43, 43, 54, 41, 80, 48, 108, 40, 116, 42, 138, 35, 146, 38, 160, 32],
    );
    ridge(
      pine,
      [0, 42, 24, 41, 42, 47, 62, 46, 86, 51, 99, 46, 120, 44, 131, 46, 147, 40, 160, 41],
    );
    for (let x = -1; x < 162; x += 4)
      forest(x, 54, 4 + ((x * x) % 5) + Math.round(Math.abs(x - 80) * 0.04));
    bar(0, 53, W, 2, grass);
  }
  horizon();
  const sky = field.slice(0, W * 54);
  // A rear view with an exposed cockpit, rear wing and four slick tyres.
  const paint = { k: ink, s: slate, g: asphalt, l: steel, w: white, r: red, b: ruby, y: yellow };
  const halfCar = [
    "....................kkkk",
    "...................kwwww",
    "..................krwwrr",
    "..................krwryy",
    "......kkkkk.......krryyy",
    ".....kggsssk.....kwrkkkk",
    ".....kskskkk.....kwrklll",
    ".....kskskkkkkkkwwwwrrrr",
    ".....kkkkkkk..kwrrrrrbbb",
    ".....kkkkkkk.kwrrrbbbkkk",
    "...........kkwwwwwwrrrkk",
    "...kkkkkkkkkwwwwrrrbbbkk",
    "..kssgssskkkbrrrbbbkkkss",
    ".kskkskkkskkkbkkkskksskk",
    ".kssssssskkkkkkkkskskkll",
    ".kskkskkkskkk..kkksskkll",
    ".kskkskkkskk.kkkskkkkkss",
    ".kskkkskkskkk..kkgkkkrrr",
    ".kkkkkkkkkkk....kkkkkbbb",
    ".kkkkkkkkkkk....kkkkkkkk",
    "..kkkkkkkkk....kkkkkkkkk",
  ];
  const racer = halfCar.map((line) => line + line.split("").reverse().join(""));
  function car(x: number) {
    bar(x - 25, 103, 50, 2, slate);
    sprite(racer, paint, x, 104);
    bar(x - 16, 91, 32, 6, ink);
    bar(x - 15, 92, 30, 4, white);
    bar(x - 14, 93, 28, 2, red);
    bar(x - 7, 92, 14, 4, red);
    for (const offset of [-17, 14]) {
      bar(x + offset, 90, 3, 8, ink);
      bar(x + offset + 1, 91, 1, 6, red);
    }
  }
  const digits: Record<string, number[]> = {
    0: [14, 17, 19, 21, 25, 17, 14],
    1: [4, 12, 4, 4, 4, 4, 14],
    2: [14, 17, 1, 2, 4, 8, 31],
    3: [30, 1, 1, 14, 1, 1, 30],
    4: [2, 6, 10, 18, 31, 2, 2],
    5: [31, 16, 16, 30, 1, 1, 30],
    6: [6, 8, 16, 30, 17, 17, 14],
    7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14],
    9: [14, 17, 17, 15, 1, 2, 12],
    ":": [0, 0, 4, 0, 0, 4, 0],
    ".": [0, 0, 0, 0, 0, 0, 4],
  };
  function timer(value: string) {
    for (const offset of [1, 0]) {
      value.split("").forEach((digit, i) =>
        digits[digit].forEach((row, y) => {
          for (let x = 0; x < 5; x++)
            if (row & (16 >> x))
              bar(56 + i * 6 + x + offset, y + 8 + offset, 1, 1, offset ? ink : white);
        }),
      );
    }
  }
  // A side-on view of the same car in the closing vignette.
  function nightDrive(canvas: HTMLCanvasElement) {
    const c = canvas.getContext("2d")!;
    const night = [
      0x080d1c, 0x111d34, 0x24344a, 0x9fbbc5, 0xfff7dc, 0xff3928, 0x9e1b24, 0xffcd61, 0x132746,
      0x254277, 0x4789ae, 0x39547c, 0x0d253e, 0x143557, 0x5bc3bd, 0xff9872,
    ];
    field.fill(blue);
    bar(0, 11, W, 14, azure);
    bar(0, 25, W, 18, ice);
    for (let n = 0; n < 37; n++) bar((n * 73) % 160, (n * n * 7) % 21, 1, 1, n % 2 ? white : steel);
    for (let j = -7; j <= 7; j++) {
      const r = Math.round(Math.sqrt(49 - j * j));
      bar(37 - r, 16 + j, 2 * r + 1, 1, white);
    }
    ridge(
      rock,
      [0, 34, 23, 22, 45, 33, 57, 23, 70, 32, 83, 24, 89, 25, 96, 20, 118, 33, 140, 27, 160, 35],
    );
    for (let x = 0, i = 0; x < W; i++) {
      const w = 5 + ((i * 5) % 8);
      const top = 20 + (((i + 2) * 13) % 17) + Math.max(0, 8 - Math.abs(x - 37));
      const wall = [fir, pine, slate][i % 3];
      bar(x, top, w, 52, wall);
      bar(x + 1, top - 2, w - 3, 2, wall);
      if (i % 2) bar(x + 2, top - 4, 1, 5, wall);
      for (let j = x + 1; j < x + w - 1; j += 3)
        for (let y = top + 2; y < 48; y += 3)
          if ((j * y + i) % 7 < 4) bar(j, y, 1, 1, y % 4 === 0 ? yellow : grass);
      x += w;
    }
    bar(0, 48, W, 1, grass);
    bar(0, 49, W, 5, ink);
    bar(0, 54, W, 12, asphalt);
    for (let x = 3; x < W; x += 27) bar(x, 62, 14, 1, steel);
    for (const x of [23, 67, 111, 155]) {
      bar(x, 31, 1, 23, ink);
      bar(x, 31, 8, 1, ink);
      bar(x + 4, 32, 4, 1, yellow);
    }
    const side = [
      "..........................................",
      "rrwwrr..........rr...yy...................",
      ".rrrr.........rrrw..kyyk..................",
      "..br.....rrrrrwwwwwwrrrrr.................",
      "..br.kkkkrrrwwwwwwwwwwrrrrrrr.............",
      "...rkkkkkkwwwwwwwwwwwwwwwrrrkkkrr.........",
      "...kkkllkkkwwwwwwwwwwwwwrrrkkkkkrrrrww....",
      "...kklllgkkrrrrrrrrrrrrrrrkkkllkkkrrrrrww.",
      "...kkkggkkkbbbbbbbbbbbbbbbkkkggkkk..bbrrrb",
      "....kkkkkk.................kkkkkk.........",
      ".....kkkk...................kkkk..........",
    ];
    bar(56, 59, 44, 2, slate);
    sprite(side, paint, 78, 60);
    const img = c.createImageData(W, 66);
    for (let i = 0; i < W * 66; i++) {
      const color = night[field[i]];
      img.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], 4 * i);
    }
    c.putImageData(img, 0, 0);
  }
  nightDrive(encore);
  return function draw(distance: number, carX: number, elapsed: number) {
    field.set(sky);
    // Project track edges, the rumble strips and the pines from a common depth.
    const turn = bend(distance) * 38;
    const center = (d: number) => 80 + turn * (1 - d) ** 2;
    const radius = (d: number) => 3 + d * 67;
    const travel = distance * 54;
    for (let y = 54; y < H; y++) {
      const d = (y - 54) / 66,
        x = Math.round(center(d)),
        width = Math.round(radius(d));
      const depth = 3 / (d + 0.08);
      const band = Math.floor(depth + travel);
      const curb = band % 2 ? white : red;
      const border = 1 + Math.round(width * 0.15);
      bar(0, y, W, 1, grass);
      for (const edge of [-1, 1]) {
        const xx = x + edge * (width + border);
        bar(xx + (edge < 0 ? -3 : 0), y, 3, 1, lime);
      }
      bar(x - width - border, y, 2 * (width + border), 1, curb);
      bar(x - width, y, 2 * width, 1, white);
      bar(x - width + 1, y, 2 * width - 2, 1, asphalt);
      if (distance > 0.925) {
        const line = (1 - distance) * 54 - (depth - 3.75);
        if (line >= 0 && line < 0.48) {
          const tile = Math.max(1, Math.round(width / 10));
          for (let j = -10; j < 10; j++)
            bar(x + j * tile, y, tile, 1, (j + Math.floor(line / 0.24)) % 2 ? ink : white);
        }
      }
    }
    for (let i = 6; i >= 0; i--) {
      for (const side of [-1, 1]) {
        const z = i + 1 - ((travel / 4.5 + side * 0.08 + 1.6) % 1);
        const d = 1 / (1 + z * 1.5) - 0.08;
        const x = center(d) + side * (radius(d) * 1.62 + 3);
        const y = Math.round(54 + 66 * d);
        forest(x + side * (d * 59 + 6), y - 4, 53 * d);
        bar(x - 13 * d, y - 1, 24 * d, 2 * d, pine);
        forest(x, y, 76 * d);
      }
    }
    car(Math.round(80 + carX * 48));
    timer(lapTime(elapsed));
    display();
  };
}
