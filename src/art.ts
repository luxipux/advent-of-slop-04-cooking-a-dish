// Shared drawings: table, board, enamel pot, steam, bubbles, particles, plates, spoons, babcia.
import type { Mood } from './host';
import { type RGB, css, mix, hex, rand, seeded } from './util';

type G = CanvasRenderingContext2D;

export const C = {
  cream: '#f6ecd6',
  red: '#b8232f',
  deepRed: '#7e1420',
  green: '#0f3b2d',
  leaf: '#2f6b3a',
  gold: '#e2ab2f',
  ink: '#2a1a12',
  enamel: '#c42d33',
  rim: '#1d2a4a',
};

/** Wooden table filling the whole visible area. */
export function drawTable(g: G, x: number, y: number, w: number, h: number): void {
  g.fillStyle = '#6b3f22';
  g.fillRect(x, y, w, h);
  const r = seeded(7);
  const plank = 78;
  for (let py = Math.floor(y / plank) * plank; py < y + h; py += plank) {
    const shade = r() * 0.12;
    g.fillStyle = `rgba(0,0,0,${shade})`;
    g.fillRect(x, py, w, plank);
    g.strokeStyle = 'rgba(30,12,4,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, py);
    g.lineTo(x + w, py);
    g.stroke();
    g.strokeStyle = 'rgba(255,220,170,0.06)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const gy = py + 10 + r() * (plank - 20);
      g.beginPath();
      g.moveTo(x, gy);
      for (let gx = x; gx <= x + w; gx += 40) g.lineTo(gx, gy + Math.sin(gx * 0.02 + i * 2 + py) * 3);
      g.stroke();
    }
  }
}

export function roundRect(g: G, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Light wooden pastry board with a dusting of flour. */
export function drawBoard(g: G, x: number, y: number, w: number, h: number, flour = 1): void {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = 18;
  g.shadowOffsetY = 8;
  roundRect(g, x, y, w, h, 22);
  const grad = g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#e2b77c');
  grad.addColorStop(1, '#c99558');
  g.fillStyle = grad;
  g.fill();
  g.restore();
  g.save();
  roundRect(g, x, y, w, h, 22);
  g.clip();
  const r = seeded(3);
  g.strokeStyle = 'rgba(120,70,30,0.18)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const gy = y + r() * h;
    g.beginPath();
    g.moveTo(x, gy);
    g.bezierCurveTo(x + w * 0.3, gy + 8 * (r() - 0.5), x + w * 0.7, gy + 10 * (r() - 0.5), x + w, gy);
    g.stroke();
  }
  if (flour > 0) {
    g.fillStyle = `rgba(255,252,245,${0.5 * flour})`;
    for (let i = 0; i < 160; i++) {
      const fx = x + r() * w;
      const fy = y + r() * h;
      g.beginPath();
      g.arc(fx, fy, 0.6 + r() * 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

export interface PotOpts {
  cx: number;
  cy: number;
  rx: number;
  depth: number;
  liquid: RGB;
  liquidAlpha?: number;
  /** How far the surface sits below the rim, 0..1. */
  level?: number;
  heat: number;
  t: number;
  /** Draws whatever floats in the pot, clipped to the liquid surface. */
  contents?: (g: G, lx: number, ly: number, lrx: number, lry: number) => void;
}

export function potSurface(o: PotOpts): { lx: number; ly: number; lrx: number; lry: number } {
  const ry = o.rx * 0.34;
  return { lx: o.cx, ly: o.cy + (o.level ?? 0.25) * ry * 1.2, lrx: o.rx * 0.93, lry: ry * 0.86 };
}

/** Red enamel pot with white dots, seen from slightly above, on a gas flame. */
export function drawPot(g: G, o: PotOpts): void {
  const { cx, cy, rx, depth } = o;
  const ry = rx * 0.34;
  const by = cy + depth;
  // stove grate and flames
  g.save();
  g.fillStyle = '#222';
  g.beginPath();
  g.ellipse(cx, by + ry * 0.5, rx * 1.02, ry * 0.75, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#555';
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(cx, by + ry * 0.45, rx * 0.95, ry * 0.65, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // body
  g.save();
  g.beginPath();
  g.moveTo(cx - rx, cy);
  g.lineTo(cx - rx * 0.94, by);
  g.ellipse(cx, by, rx * 0.94, ry * 0.94, 0, Math.PI, 0, true);
  g.lineTo(cx + rx, cy);
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI, false);
  g.closePath();
  const body = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
  body.addColorStop(0, '#7d1219');
  body.addColorStop(0.3, C.enamel);
  body.addColorStop(0.45, '#e2575a');
  body.addColorStop(0.75, '#a71f27');
  body.addColorStop(1, '#5a0c12');
  g.fillStyle = body;
  g.fill();
  g.clip();
  g.fillStyle = 'rgba(255,248,235,0.92)';
  for (let row = 0; row < 5; row++) {
    for (let i = -6; i <= 6; i++) {
      const u = (i + (row % 2) * 0.5) / 6.5;
      if (Math.abs(u) > 0.95) continue;
      const px = cx + u * rx;
      const py = cy + ry * Math.sqrt(1 - u * u) + 14 + row * (depth / 5);
      const squash = Math.sqrt(1 - u * u);
      g.beginPath();
      g.ellipse(px, py, 5 * squash + 1, 5, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
  // flames licking up around the bottom
  g.save();
  if (o.heat > 0.02) {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.08 + (0.84 * i) / (n - 1));
      const fx = cx + Math.cos(a) * rx * 0.9;
      const fy = by + Math.sin(a) * ry * 0.94 + 8;
      const fh = o.heat * 30 * (0.75 + 0.25 * Math.sin(o.t * 17 + i * 2.3));
      const grad = g.createLinearGradient(fx, fy, fx, fy - fh);
      grad.addColorStop(0, 'rgba(70,120,255,0.95)');
      grad.addColorStop(0.6, `rgba(120,170,255,${0.6})`);
      grad.addColorStop(1, `rgba(255,170,60,${0.4 * o.heat})`);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(fx - 6, fy);
      g.quadraticCurveTo(fx - 4, fy - fh * 0.6, fx, fy - fh);
      g.quadraticCurveTo(fx + 4, fy - fh * 0.6, fx + 6, fy);
      g.fill();
    }
  }
  g.restore();
  // handles
  for (const s of [-1, 1]) {
    g.fillStyle = C.rim;
    roundRect(g, cx + s * rx - (s > 0 ? 0 : 22), cy + 8, 22, 11, 5);
    g.fill();
  }
  // inside
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.clip();
  const inner = g.createLinearGradient(0, cy - ry, 0, cy + ry);
  inner.addColorStop(0, '#d9d2c4');
  inner.addColorStop(1, '#8c857a');
  g.fillStyle = inner;
  g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  const s = potSurface(o);
  g.beginPath();
  g.ellipse(s.lx, s.ly, s.lrx, s.lry, 0, 0, Math.PI * 2);
  g.fillStyle = css(o.liquid, o.liquidAlpha ?? 1);
  g.fill();
  g.save();
  g.clip();
  // soft light on the surface
  const shine = g.createRadialGradient(s.lx - s.lrx * 0.3, s.ly - s.lry * 0.4, 2, s.lx, s.ly, s.lrx);
  shine.addColorStop(0, 'rgba(255,255,255,0.22)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = shine;
  g.fillRect(s.lx - s.lrx, s.ly - s.lry, s.lrx * 2, s.lry * 2);
  o.contents?.(g, s.lx, s.ly, s.lrx, s.lry);
  g.restore();
  g.restore();
  // rim
  g.strokeStyle = C.rim;
  g.lineWidth = 6;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.ellipse(cx, cy - 1.5, rx - 1, ry - 1, 0, Math.PI * 1.1, Math.PI * 1.6);
  g.stroke();
}

interface Puff { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number }

/** Rising steam. Rate is puffs per second. */
export class Steam {
  private list: Puff[] = [];
  private acc = 0;
  update(dt: number, x: number, y: number, w: number, rate: number): void {
    this.acc += rate * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      this.list.push({ x: x + rand(-w, w), y, vx: rand(-6, 6), vy: rand(-38, -22), r: rand(8, 16), life: 0, max: rand(1.6, 2.8) });
    }
    for (const p of this.list) {
      p.life += dt;
      p.x += (p.vx + Math.sin(p.life * 2.4 + p.max * 9) * 10) * dt;
      p.y += p.vy * dt;
      p.r += 11 * dt;
    }
    this.list = this.list.filter((p) => p.life < p.max);
  }
  draw(g: G): void {
    for (const p of this.list) {
      const k = p.life / p.max;
      const a = Math.sin(Math.PI * k) * 0.32;
      const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      grad.addColorStop(0, `rgba(255,255,255,${a})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      g.fill();
    }
  }
}

interface Bubble { x: number; y: number; r: number; max: number; age: number; popped: number }

/** Bubbles that swell and pop on a liquid surface. */
export class Bubbles {
  private list: Bubble[] = [];
  private acc = 0;
  update(dt: number, cx: number, cy: number, rx: number, ry: number, rate: number, onPop?: () => void): void {
    this.acc += rate * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      const a = rand(0, Math.PI * 2);
      const d = Math.sqrt(Math.random()) * 0.85;
      this.list.push({ x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, r: 0.5, max: rand(2.5, 6.5), age: 0, popped: 0 });
    }
    for (const b of this.list) {
      b.age += dt;
      if (b.popped > 0) b.popped += dt;
      else if (b.r < b.max) b.r += dt * 14;
      else {
        b.popped = 0.001;
        onPop?.();
      }
    }
    this.list = this.list.filter((b) => b.popped < 0.25);
  }
  draw(g: G, liquid: RGB): void {
    const light = css(mix(liquid, [255, 255, 255], 0.45), 0.9);
    const dark = css(mix(liquid, [0, 0, 0], 0.35), 0.7);
    g.lineWidth = 1.2;
    for (const b of this.list) {
      if (b.popped > 0) {
        g.strokeStyle = css(mix(liquid, [255, 255, 255], 0.5), 1 - b.popped / 0.25);
        g.beginPath();
        g.ellipse(b.x, b.y, b.max + b.popped * 30, (b.max + b.popped * 30) * 0.5, 0, 0, Math.PI * 2);
        g.stroke();
      } else {
        g.fillStyle = dark;
        g.beginPath();
        g.ellipse(b.x, b.y + 1, b.r, b.r * 0.6, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = light;
        g.beginPath();
        g.ellipse(b.x - b.r * 0.25, b.y - b.r * 0.2, b.r * 0.45, b.r * 0.3, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}

export interface Bit {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; color: string;
  rot: number; vr: number; grav: number; kind: 'dot' | 'puff' | 'strip' | 'spark';
}

/** Small loose things: flour, shreds, peel, sparkles, splashes. */
export class Bits {
  list: Bit[] = [];
  add(b: Partial<Bit> & { x: number; y: number }): void {
    this.list.push({ vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff', rot: rand(0, 6), vr: 0, grav: 0, kind: 'dot', ...b });
  }
  update(dt: number): void {
    for (const b of this.list) {
      b.life += dt;
      b.vy += b.grav * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
    }
    this.list = this.list.filter((b) => b.life < b.max);
  }
  draw(g: G): void {
    for (const b of this.list) {
      const k = b.life / b.max;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.rot);
      if (b.kind === 'puff') {
        g.globalAlpha = (1 - k) * 0.5;
        g.fillStyle = b.color;
        g.beginPath();
        g.arc(0, 0, b.size * (1 + k * 2), 0, Math.PI * 2);
        g.fill();
      } else if (b.kind === 'strip') {
        g.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1;
        g.strokeStyle = b.color;
        g.lineWidth = b.size * 0.5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-b.size * 1.5, 0);
        g.quadraticCurveTo(0, -b.size * 1.4, b.size * 1.5, 0);
        g.stroke();
      } else if (b.kind === 'spark') {
        g.globalAlpha = Math.sin(Math.PI * k);
        g.fillStyle = b.color;
        const s = b.size;
        g.beginPath();
        g.moveTo(0, -s);
        g.quadraticCurveTo(0, 0, s, 0);
        g.quadraticCurveTo(0, 0, 0, s);
        g.quadraticCurveTo(0, 0, -s, 0);
        g.quadraticCurveTo(0, 0, 0, -s);
        g.fill();
      } else {
        g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
        g.fillStyle = b.color;
        g.beginPath();
        g.arc(0, 0, b.size, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }
}

/** White plate with a blue dotted folk border. */
export function drawPlate(g: G, cx: number, cy: number, rx: number, ry: number): void {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = 14;
  g.shadowOffsetY = 6;
  g.fillStyle = '#fbf8f1';
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.fillStyle = '#efe8da';
  g.beginPath();
  g.ellipse(cx, cy + ry * 0.04, rx * 0.72, ry * 0.7, 0, 0, Math.PI * 2);
  g.fill();
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const px = cx + Math.cos(a) * rx * 0.86;
    const py = cy + Math.sin(a) * ry * 0.86;
    g.fillStyle = '#2b4f9e';
    g.beginPath();
    g.ellipse(px, py, rx * 0.035, ry * 0.07, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7fa6e0';
    g.beginPath();
    g.ellipse(px, py, rx * 0.015, ry * 0.03, 0, 0, Math.PI * 2);
    g.fill();
  }
}

/** A deep bowl seen from above at an angle, filled with soup or stew. */
export function drawBowl(g: G, cx: number, cy: number, rx: number, fill: RGB, contents?: (g: G, rx: number, ry: number) => void): void {
  const ry = rx * 0.42;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.4)';
  g.shadowBlur = 16;
  g.shadowOffsetY = 8;
  g.fillStyle = '#fbf8f1';
  g.beginPath();
  g.moveTo(cx - rx, cy);
  g.bezierCurveTo(cx - rx, cy + ry * 2.2, cx + rx, cy + ry * 2.2, cx + rx, cy);
  g.fill();
  g.restore();
  g.fillStyle = '#2b4f9e';
  for (let i = -4; i <= 4; i++) {
    const u = i / 5;
    g.beginPath();
    g.arc(cx + u * rx * 0.9, cy + ry * (0.9 - u * u * 0.5), 4, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#efe8da';
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.ellipse(cx, cy + 3, rx * 0.88, ry * 0.8, 0, 0, Math.PI * 2);
  g.fillStyle = css(fill);
  g.fill();
  g.clip();
  g.translate(cx, cy + 3);
  contents?.(g, rx * 0.88, ry * 0.8);
  g.restore();
  g.strokeStyle = '#d8d0c0';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.stroke();
}

/** Wooden spoon for the taste verdict; empty ones are faint. */
export function drawSpoon(g: G, x: number, y: number, s: number, filled: boolean, pop = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s * pop, s * pop);
  g.rotate(-0.5);
  g.globalAlpha = filled ? 1 : 0.28;
  g.fillStyle = filled ? '#c98b4a' : '#fff';
  g.strokeStyle = filled ? '#7a4a1e' : 'rgba(255,255,255,0.6)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.ellipse(0, -10, 7, 10, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  roundRect(g, -2, -1, 4, 24, 2);
  g.fill();
  g.stroke();
  if (filled) {
    g.fillStyle = 'rgba(255,230,190,0.6)';
    g.beginPath();
    g.ellipse(-2, -13, 2.5, 4, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Babcia's portrait as inline SVG: headscarf, round glasses, mood in the brows and mouth. */
export function babciaSvg(mood: Mood): string {
  const mouth = {
    smile: 'M38 66 Q50 76 62 66',
    proud: 'M36 64 Q50 80 64 64 Q50 72 36 64Z',
    hmm: 'M40 69 Q50 67 60 70',
    sigh: 'M42 71 Q50 64 58 71',
  }[mood];
  const brow = {
    smile: ['M30 40 Q36 36 42 39', 'M58 39 Q64 36 70 40'],
    proud: ['M30 38 Q36 33 42 37', 'M58 37 Q64 33 70 38'],
    hmm: ['M30 37 Q36 39 42 40', 'M58 37 Q64 35 70 36'],
    sigh: ['M30 41 Q36 36 42 37', 'M58 37 Q64 36 70 41'],
  }[mood];
  const eyes = mood === 'sigh' || mood === 'proud'
    ? '<path d="M32 48 Q36 51 40 48 M60 48 Q64 51 68 48" stroke="#2a1a12" stroke-width="2" fill="none" stroke-linecap="round"/>'
    : '<circle cx="36" cy="48" r="2.6" fill="#2a1a12"/><circle cx="64" cy="48" r="2.6" fill="#2a1a12"/>';
  const dots = Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI * (1.05 + i * 0.11);
    return `<circle cx="${50 + Math.cos(a) * 40}" cy="${52 + Math.sin(a) * 38}" r="2.6" fill="#f6ecd6"/>`;
  }).join('');
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="49" fill="#f6ecd6"/>
  <path d="M8 98 Q10 74 30 70 L70 70 Q90 74 92 98Z" fill="#2f6b3a"/>
  <path d="M42 78 L50 92 L58 78Z" fill="#f6ecd6"/>
  <ellipse cx="50" cy="52" rx="27" ry="29" fill="#f1c9a2"/>
  <path d="M9 56 Q8 12 50 10 Q92 12 91 56 Q84 30 50 27 Q16 30 9 56Z" fill="#b8232f"/>
  ${dots}
  <path d="M22 70 Q30 82 26 92 L18 90 Q22 80 22 70Z M78 70 Q70 82 74 92 L82 90 Q78 80 78 70Z" fill="#b8232f"/>
  <circle cx="31" cy="60" r="5" fill="#e88a7a" opacity="0.55"/><circle cx="69" cy="60" r="5" fill="#e88a7a" opacity="0.55"/>
  ${eyes}
  <circle cx="36" cy="48" r="8.5" fill="none" stroke="#6b4a2a" stroke-width="2"/>
  <circle cx="64" cy="48" r="8.5" fill="none" stroke="#6b4a2a" stroke-width="2"/>
  <path d="M44.5 48 Q50 45 55.5 48" fill="none" stroke="#6b4a2a" stroke-width="2"/>
  <path d="${brow[0]}" stroke="#a5a09a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="${brow[1]}" stroke="#a5a09a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M48 52 Q47 59 51 59" stroke="#c99470" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="${mouth}" stroke="#8a3a2a" stroke-width="2.6" fill="${mood === 'proud' ? '#8a3a2a' : 'none'}" stroke-linecap="round"/>
</svg>`;
}

/** A repeating paper-cut (wycinanki) strip for the header, drawn as SVG. */
export function wycinankiStrip(): string {
  const petal = (a: number, len: number, w: number, fill: string): string => {
    const rad = (a * Math.PI) / 180;
    const x = 40 + Math.cos(rad) * len;
    const y = 22 + Math.sin(rad) * len;
    return `<ellipse cx="${(40 + x) / 2}" cy="${(22 + y) / 2}" rx="${len / 2}" ry="${w}" transform="rotate(${a} ${(40 + x) / 2} ${(22 + y) / 2})" fill="${fill}"/>`;
  };
  let flower = '';
  for (let i = 0; i < 8; i++) flower += petal(i * 45, 15, 4.5, i % 2 ? '#b8232f' : '#e2ab2f');
  for (let i = 0; i < 8; i++) flower += petal(i * 45 + 22.5, 9, 3, '#2f6b3a');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="44" viewBox="0 0 80 44">
  <path d="M0 22 Q10 12 20 22 T40 22 T60 22 T80 22" stroke="#2f6b3a" stroke-width="2" fill="none"/>
  <path d="M8 18 q4 -8 10 -6 q-2 6 -10 6Z M62 26 q4 8 10 6 q-2 -6 -10 -6Z" fill="#2f6b3a"/>
  ${flower}
  <circle cx="40" cy="22" r="4.5" fill="#1d2a4a"/><circle cx="40" cy="22" r="2" fill="#f6ecd6"/>
  <circle cx="2" cy="22" r="2.5" fill="#b8232f"/><circle cx="78" cy="22" r="2.5" fill="#b8232f"/>
</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const rgb = hex;
