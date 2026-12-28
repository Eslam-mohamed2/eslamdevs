// 3D logos drawn only with text characters. Each logo is a cloud of points that is lit,
// turned and printed into a grid of characters. Changing logo flies the points to new places.
(() => {
  const hero = document.getElementById('home');
  const canvas = document.getElementById('stage');
  const slot = document.getElementById('slot');
  const ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { sin, cos, min, max, hypot, PI, random } = Math;
  const RAMP = '.,:;=+ox*X#%&@';
  const FIELD = '01{}[]<>/|;=+$';
  const COUNT = 26000;
  const GRID = 132;
  const U = GRID / 2;
  const DEPTH = 0.2;
  const RAISE = 0.11;
  const LEVELS = 8;

  // ---- Shapes ----
  const mask = (paint) => {
    const c = document.createElement('canvas');
    c.width = c.height = GRID;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.translate(U, U);
    g.scale(U, U);
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineJoin = g.lineCap = 'round';
    paint(g);
    const d = g.getImageData(0, 0, GRID, GRID).data;
    return (x, y) => x >= 0 && y >= 0 && x < GRID && y < GRID && d[(y * GRID + x) * 4 + 3] > 120;
  };
  const poly = (g, points) => {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  const word = (g, text, size, x, y, squeeze = 1) => {
    g.save();
    g.translate(x, y);
    g.scale(size / 100 * squeeze, size / 100);
    g.font = '900 100px Arial, Helvetica, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 0, 0);
    g.restore();
  };
  // Each point: x, y, z, normal x, y, z, and the color: 0 main, 1 raised mark, 2 flat second color.
  const solid = (paintPlate, paintMark, raise = RAISE) => {
    const plate = mask(paintPlate);
    const mark = mask(paintMark);
    const second = raise ? 1 : 2;
    const out = [];
    for (let y = 0; y < GRID; y += 1) {
      for (let x = 0; x < GRID; x += 1) {
        if (!plate(x, y)) continue;
        const px = (x + 0.5) / U - 1;
        const py = (y + 0.5) / U - 1;
        const front = mark(x, y);
        const back = mark(GRID - 1 - x, y);
        out.push([px, py, -DEPTH - (front ? raise : 0), 0, 0, -1, front ? second : 0]);
        if ((x + y) % 2) out.push([px, py, DEPTH + (back ? raise : 0), 0, 0, 1, back ? second : 0]);
        let nx = 0;
        let ny = 0;
        for (let i = -1; i < 2; i += 1) for (let j = -1; j < 2; j += 1) if (!plate(x + i, y + j)) { nx += i; ny += j; }
        const l = hypot(nx, ny);
        if (l) for (let z = -DEPTH; z <= DEPTH; z += 2 / U) out.push([px, py, z, nx / l, ny / l, 0, !raise && front ? 2 : 0]);
      }
    }
    return out;
  };
  const cylinder = () => {
    const out = [];
    const r = 0.72;
    for (const [top, bottom] of [[-0.9, -0.38], [-0.26, 0.26], [0.38, 0.9]]) {
      for (let a = 0; a < 2 * PI; a += 0.022) {
        for (let y = top; y <= bottom; y += 0.024) {
          const light = Math.abs(((a * 5) / (2 * PI)) % 1 - 0.5) < 0.14 && Math.abs(y - (top + bottom) / 2) < 0.07;
          out.push([r * cos(a), y, r * sin(a), cos(a), 0, sin(a), light ? 1 : 0]);
        }
      }
      for (let x = -r; x <= r; x += 0.024) {
        for (let z = -r; z <= r; z += 0.024) {
          if (hypot(x, z) > r) continue;
          out.push([x, top, z, 0, -1, 0, 0]);
          if (random() < 0.12) out.push([x, bottom, z, 0, 1, 0, 0]);
        }
      }
    }
    return out;
  };
  const boxes = (g) => {
    const s = 0.215;
    [[-0.17, -0.66, 1], [-0.42, -0.41, 3], [-0.67, -0.16, 5]].forEach(([x, y, n]) => {
      for (let i = 0; i < n; i += 1) g.fillRect(x + i * 0.25, y, s, s);
    });
  };
  // One Python snake. The other is the same shape turned halfway round.
  const SNAKE = new Path2D('M14.25.18l.9.2.73.26.59.3.45.32.34.34.25.34.16.33.1.3.04.26.02.2-.01.13V8.5l-.05.63-.13.55-.21.46-.26.38-.3.31-.33.25-.35.19-.35.14-.33.1-.3.07-.26.04-.21.02H8.77l-.69.05-.59.14-.5.22-.41.27-.33.32-.27.35-.2.36-.15.37-.1.35-.07.32-.04.27-.02.21v3.06H3.17l-.21-.03-.28-.07-.32-.12-.35-.18-.36-.26-.36-.36-.35-.46-.32-.59-.28-.73-.21-.88-.14-1.05-.05-1.23.06-1.22.16-1.04.24-.87.32-.71.36-.57.4-.44.42-.33.42-.24.4-.16.36-.1.32-.05.24-.01h.16l.06.01h8.16v-.83H6.18l-.01-2.75-.02-.37.05-.34.11-.31.17-.28.25-.26.31-.23.38-.2.44-.18.51-.15.58-.12.64-.1.71-.06.77-.04.84-.02 1.27.05z');
  const snake = (g, turned) => {
    g.save();
    g.scale(0.077, 0.077);
    if (turned) g.rotate(PI);
    g.translate(-12, -12);
    g.fill(SNAKE);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(8.95, 3.1, 1.2, 0, 7); g.fill();
    g.restore();
  };
  const logos = {
    csharp: { color: [178, 128, 255], text: 'C# runs the APIs behind Miqat and the Talabat-style shop.', make: () => solid(
      (g) => { g.lineWidth = 0.22; poly(g, [0, 1, 2, 3, 4, 5].map((i) => [0.84 * sin((i * PI) / 3), 0.84 * cos((i * PI) / 3)])); g.stroke(); },
      (g) => {
        g.lineWidth = 0.17; g.lineCap = 'butt'; g.beginPath(); g.arc(-0.24, 0, 0.34, 0.8, 2 * PI - 0.8); g.stroke();
        g.lineWidth = 0.085;
        [[0.31, -0.3, 0.23, 0.3], [0.53, -0.3, 0.45, 0.3], [0.15, -0.115, 0.64, -0.115], [0.12, 0.115, 0.61, 0.115]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });
      }) },
    angular: { color: [255, 70, 104], text: 'Angular runs the Miqat and FreshCart screens.', make: () => {
      const at = (p) => p.map(([x, y]) => [(x - 125) / 104, (y - 130) / 104]);
      return solid(
        (g) => poly(g, at([[125, 30], [31.9, 63.2], [46.1, 186.3], [125, 230], [203.9, 186.3], [218.1, 63.2]])),
        (g) => { poly(g, at([[125, 52.1], [66.8, 182.6], [88.5, 182.6], [100.2, 153.4], [149.6, 153.4], [161.3, 182.6], [183, 182.6]])); g.globalCompositeOperation = 'destination-out'; poly(g, at([[142, 135.4], [108, 135.4], [125, 94.5]])); });
    } },
    typescript: { color: [70, 150, 255], text: 'TypeScript is the front end language in Miqat and FreshCart.', make: () => solid(
      (g) => { g.beginPath(); g.roundRect(-0.84, -0.84, 1.68, 1.68, 0.14); g.fill(); },
      (g) => word(g, 'TS', 0.98, 0.1, 0.25)) },
    javascript: { color: [250, 218, 40], mark: [46, 37, 6], text: 'JavaScript runs this page and draws these logos.', make: () => solid(
      (g) => { g.beginPath(); g.roundRect(-0.84, -0.84, 1.68, 1.68, 0.06); g.fill(); },
      (g) => {
        g.lineWidth = 0.2; g.lineCap = 'butt';
        g.beginPath(); g.moveTo(-0.16, -0.46); g.lineTo(-0.16, 0.34); g.quadraticCurveTo(-0.16, 0.6, -0.38, 0.6); g.quadraticCurveTo(-0.54, 0.6, -0.64, 0.4); g.stroke();
        g.beginPath(); g.moveTo(0.67, -0.2); g.bezierCurveTo(0.56, -0.46, 0.16, -0.42, 0.18, -0.14); g.bezierCurveTo(0.2, 0.14, 0.68, 0.02, 0.68, 0.32); g.bezierCurveTo(0.68, 0.66, 0.24, 0.68, 0.11, 0.38); g.stroke();
      }) },
    python: { color: [74, 148, 220], mark: [255, 212, 59], text: 'Python runs the 14 programs that check my AI challenges.', make: () => solid(
      (g) => { snake(g, false); snake(g, true); },
      (g) => snake(g, true), 0) },
    sql: { color: [38, 208, 190], text: 'SQL data lives in PostgreSQL for Miqat and SQL Server for the Talabat-style API.', make: cylinder },
    docker: { color: [44, 172, 255], text: 'Docker packs the Miqat API and my AI challenges.', make: () => {
      const body = (g) => {
        g.beginPath(); g.moveTo(-0.96, 0.12); g.lineTo(0.56, 0.12);
        g.quadraticCurveTo(0.6, -0.06, 0.52, -0.24); g.quadraticCurveTo(0.74, -0.2, 0.76, -0.02); g.quadraticCurveTo(0.9, -0.06, 0.98, 0.02);
        g.bezierCurveTo(0.92, 0.22, 0.78, 0.24, 0.68, 0.24); g.bezierCurveTo(0.5, 0.66, 0.16, 0.84, -0.3, 0.84); g.bezierCurveTo(-0.78, 0.84, -0.97, 0.56, -0.96, 0.12); g.fill();
      };
      return solid((g) => { body(g); boxes(g); }, (g) => { boxes(g); g.beginPath(); g.arc(-0.5, 0.4, 0.075, 0, 7); g.fill(); });
    } },
    rust: { color: [255, 132, 56], text: 'Rust is one of the six languages I build AI challenges in.', make: () => solid(
      (g) => {
        g.lineWidth = 0.2; g.beginPath(); g.arc(0, 0, 0.76, 0, 7); g.stroke();
        for (let i = 0; i < 24; i += 1) { g.save(); g.rotate((i * PI) / 12); poly(g, [[-0.075, -0.82], [0, -0.98], [0.075, -0.82]]); g.restore(); }
        word(g, 'R', 1.24, 0.03, 0.07, 1.1); g.fillRect(-0.62, 0.36, 0.7, 0.13); g.fillRect(-0.62, -0.4, 0.4, 0.13);
      },
      (g) => word(g, 'R', 1.24, 0.03, 0.07, 1.1)) }
  };
  const names = ['csharp', 'typescript', 'javascript', 'python', 'rust', 'sql', 'angular', 'docker'];
  const markOf = (name) => logos[name].mark || logos[name].color.map((v) => v * 0.1 + 230);
  const cloud = (name) => {
    const logo = logos[name];
    if (logo.points) return logo.points;
    const raw = logo.make();
    for (let i = raw.length - 1; i > 0; i -= 1) { const j = (random() * (i + 1)) | 0; [raw[i], raw[j]] = [raw[j], raw[i]]; }
    logo.points = new Float32Array(COUNT * 7);
    for (let i = 0; i < COUNT; i += 1) logo.points.set(raw[i % raw.length], i * 7);
    return logo.points;
  };
  const drift = new Float32Array(COUNT * 4).map((_, i) => (i % 4 === 3 ? random() : random() * 2 - 1));

  // ---- Character grid ----
  let D, W, H, cw, ch, cols, rows, cx, cy, R, phone, depth, light, kind, fadeX, fadeY;
  const atlas = document.createElement('canvas');
  const ink = atlas.getContext('2d');
  let atlasKey = '';
  const accent = () => { const n = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--acc').trim().slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  let acc = accent();
  const size = () => {
    const box = hero.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    D = min(devicePixelRatio || 1, 2);
    W = box.width; H = box.height; phone = innerWidth <= 900;
    canvas.width = W * D; canvas.height = H * D;
    R = min(s.width * 0.47, s.height * (phone ? 0.42 : 0.45), 330);
    cw = max(3, Math.round((phone ? 4.5 : max(5.5, R / 44)) * D));
    ch = Math.round(cw * 1.72);
    cols = Math.ceil(canvas.width / cw); rows = Math.ceil(canvas.height / ch);
    cx = (s.left - box.left + s.width / 2) * D; cy = (s.top - box.top + s.height / 2 + (phone ? 6 : 0)) * D;
    depth = new Float32Array(cols * rows); light = new Float32Array(cols * rows); kind = new Uint8Array(cols * rows);
    const ramp = (v, a, b) => min(1, max(0, (v - a) / (b - a)));
    fadeX = Float32Array.from({ length: cols }, (_, c) => (phone ? 1 : ramp((c * cw) / D, s.left - box.left - 40, s.left - box.left + 200)));
    fadeY = Float32Array.from({ length: rows }, (_, r) => (phone ? 1 - ramp((r * ch) / D, s.height * 0.72, s.height * 0.98) : 1 - ramp((r * ch) / D, H - 210, H - 130)));
    atlasKey = '';
  };
  const buildAtlas = (color, mark) => {
    const key = [...color, ...mark].map((v) => v | 0).join() + acc.join();
    if (key === atlasKey) return;
    atlasKey = key;
    atlas.width = RAMP.length * cw; atlas.height = (LEVELS * 2 + 4) * ch;
    ink.font = `700 ${(cw / 0.56).toFixed(1)}px "Ubuntu Sans Mono", monospace`;
    ink.textAlign = 'center'; ink.textBaseline = 'middle';
    const row = (n, text, rgb) => { ink.fillStyle = `rgb(${rgb.map((v) => min(255, v) | 0).join()})`; for (let i = 0; i < text.length; i += 1) ink.fillText(text[i], (i + 0.5) * cw, (n + 0.54) * ch); };
    for (let i = 0; i < LEVELS; i += 1) {
      const l = i / (LEVELS - 1);
      const glow = max(0, l - 0.72) * 1.6;
      row(i, RAMP, color.map((v) => v * (0.5 + 0.66 * l) + 255 * glow));
      row(LEVELS + i, RAMP, mark.map((v) => v * (0.62 + 0.42 * l)));
    }
    for (let i = 0; i < 4; i += 1) row(LEVELS * 2 + i, FIELD, acc.map((v) => v * [0.13, 0.2, 0.3, 0.6][i]));
  };

  // ---- Movement ----
  let from = 'csharp';
  let to = 'csharp';
  let start = -9;
  let mx = -999, my = -999, lookX = 0, lookY = 0, seeX = 0, seeY = 0;
  const DURATION = 1.5;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

  const draw = (t) => {
    const g = min(1, (t - start) / DURATION);
    const a = cloud(from);
    const b = cloud(to);
    const mix = ease(g);
    const blend = (a, b) => a.map((v, i) => v + (b[i] - v) * mix);
    buildAtlas(blend(logos[from].color, logos[to].color), blend(markOf(from), markOf(to)));
    seeX += (lookX - seeX) * 0.06; seeY += (lookY - seeY) * 0.06;
    const turn = (calm ? -0.42 : sin(t * 0.55) * 0.62) + seeX * 0.5 + (from === to ? 0 : mix * 2 * PI);
    const tip = 0.2 + (calm ? 0 : sin(t * 0.41) * 0.1) - seeY * 0.4;
    const c1 = cos(turn), s1 = sin(turn), c2 = cos(tip), s2 = sin(tip);
    const lx = -0.9 + seeX * 1.6, ly = -1.3 + seeY, lz = -1.7;
    const sheen = ((t * 0.8) % 5) - 1.6;
    const moving = g < 1 && from !== to;
    depth.fill(9);
    for (let i = 0; i < COUNT; i += 1) {
      const p = i * 7;
      let x = b[p], y = b[p + 1], z = b[p + 2], nx = b[p + 3], ny = b[p + 4], nz = b[p + 5], w = b[p + 6];
      if (moving) {
        const q = i * 4;
        const k = ease(min(1, max(0, g * 1.55 - drift[q + 3] * 0.55)));
        const burst = sin(PI * k) * 0.75;
        x = a[p] + (x - a[p]) * k + drift[q] * burst;
        y = a[p + 1] + (y - a[p + 1]) * k + drift[q + 1] * burst;
        z = a[p + 2] + (z - a[p + 2]) * k + drift[q + 2] * burst;
        if (k < 0.5) { nx = a[p + 3]; ny = a[p + 4]; nz = a[p + 5]; w = a[p + 6]; }
      }
      const X = x * c1 + z * s1;
      const Z0 = z * c1 - x * s1;
      const Y = y * c2 - Z0 * s2;
      const Z = Z0 * c2 + y * s2;
      const k = 3.6 / (3.6 + Z);
      let sx = cx + X * R * D * k;
      let sy = cy + Y * R * D * k;
      const dx = sx - mx, dy = sy - my;
      const near = hypot(dx, dy) / D;
      if (near < 74 && near > 0.01) { const push = ((1 - near / 74) * 46) / near; sx += dx * push; sy += dy * push; }
      const c = (sx / cw) | 0, r = (sy / ch) | 0;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const cell = r * cols + c;
      if (Z >= depth[cell]) continue;
      const NX = nx * c1 + nz * s1;
      const n0 = nz * c1 - nx * s1;
      const NY = ny * c2 - n0 * s2;
      const NZ = n0 * c2 + ny * s2;
      if (!moving && NX * X + NY * Y + NZ * (Z + 3.6) > 0) continue;
      const ax = lx - X, ay = ly - Y, az = lz - Z;
      const facing = max(0, (NX * ax + NY * ay + NZ * az) / hypot(ax, ay, az));
      const band = Math.abs(x + y * 0.5 - sheen);
      let l = 0.2 + 0.86 * facing ** 1.5 + (band < 0.16 ? (1 - band / 0.16) * 0.34 : 0);
      l = w === 1 ? 0.5 + l * 0.52 : l * 0.86;
      depth[cell] = Z; light[cell] = min(0.999, l); kind[cell] = w;
    }
    // Close pinholes: an empty cell between two filled ones takes its neighbor's light.
    for (let i = 1; i < depth.length - 1; i += 1) if (!moving && depth[i] === 9 && depth[i - 1] < 9 && depth[i + 1] < 9) { depth[i] = depth[i - 1]; light[i] = light[i - 1]; kind[i] = kind[i - 1]; }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const wave = t * 0.5;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const cell = r * cols + c;
        if (depth[cell] < 9) {
          const l = light[cell];
          const gx = (l * RAMP.length) | 0;
          const gy = ((l * LEVELS) | 0) + (kind[cell] ? LEVELS : 0);
          ctx.drawImage(atlas, gx * cw, gy * ch, cw, ch, c * cw, r * ch, cw, ch);
          continue;
        }
        // Quiet characters drift behind the logo and light up near the mouse.
        const fade = fadeX[c] * fadeY[r];
        if (!fade) continue;
        const v = sin(c * 0.075 + wave) + sin(r * 0.16 - wave * 0.8) + sin((c + r * 2) * 0.05 + wave * 0.6);
        const torch = max(0, 1 - hypot(c * cw - mx, r * ch - my) / (150 * D));
        const h = (c * 73856093) ^ (r * 19349663);
        const level = ((h >>> 5) % 13 === 0 ? 1.4 + v * 0.8 + torch * 2 : torch * 3.4 - 0.4) * fade;
        if (level <= 0.35) continue;
        const glyph = ((h >>> 3) + ((t * (0.4 + ((h >>> 9) & 7) * 0.12)) | 0)) % FIELD.length;
        ctx.drawImage(atlas, glyph * cw, (LEVELS * 2 + min(3, level | 0)) * ch, cw, ch, c * cw, r * ch, cw, ch);
      }
    }
  };

  // ---- Running it ----
  let on = false;
  let clock = 0;
  let last = 0;
  let nextAt = 6;
  let paused = false;
  const changed = [];
  const pick = (name, byUser) => {
    if (!logos[name]) return false;
    if (name !== to) {
      from = calm ? name : to;
      to = name;
      start = calm ? -9 : clock;
      if (calm) draw(2);
      changed.forEach((f) => f(name, logos[name].text));
    }
    nextAt = byUser ? clock + 14 : clock + 5.5;
    return true;
  };
  const next = (byUser) => pick(names[(names.indexOf(to) + 1) % names.length], byUser);
  const loop = (now) => {
    if (!on) return;
    const step = min(0.05, (now - last) / 1000);
    last = now;
    if (!paused || clock - start < DURATION) clock += step;
    if (!paused && clock > nextAt) next(false);
    draw(clock);
    requestAnimationFrame(loop);
  };
  size();
  if (calm) { draw(2); document.fonts.ready.then(() => { atlasKey = ''; draw(2); }); }
  // Build the other logos while the browser is idle, so the first change is smooth.
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  const prepare = () => { const name = names.find((n) => !logos[n].points); if (name) { cloud(name); idle(prepare); } };
  setTimeout(() => idle(prepare), 1800);
  let w0 = innerWidth;
  new ResizeObserver(() => { size(); draw(calm ? 2 : clock); }).observe(slot);
  addEventListener('resize', () => { if (innerWidth !== w0) { w0 = innerWidth; size(); draw(calm ? 2 : clock); } });
  document.fonts.ready.then(() => { atlasKey = ''; });
  if (!calm) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; last = performance.now(); requestAnimationFrame(loop); } else if (!e.isIntersecting) on = false;
    }).observe(slot);
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const box = hero.getBoundingClientRect();
      mx = (e.clientX - box.left) * D; my = (e.clientY - box.top) * D;
      lookX = e.clientX / innerWidth - 0.5; lookY = e.clientY / innerHeight - 0.5;
    });
    hero.addEventListener('pointerleave', () => { mx = my = -999; lookX = lookY = 0; });
  }
  slot.style.pointerEvents = 'auto';
  slot.addEventListener('click', () => next(true));
  window.stage = {
    names, pick, next,
    onChange: (f) => changed.push(f),
    togglePause: () => { paused = !paused; if (!paused) nextAt = clock + 3; return paused; },
    recolor: () => { acc = accent(); if (calm) draw(2); }
  };
})();
