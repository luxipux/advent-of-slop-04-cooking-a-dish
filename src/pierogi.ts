import { Bits, Bubbles, C, Steam, drawBoard, drawPlate, drawPot, drawSpoon, potSurface, roundRect } from './art';
import { sfx } from './audio';
import { type Dish, type Mood, type Pt, type Step, host } from './host';
import { type RGB, clamp, css, dist, easeInOut, easeOut, hex, inEllipse, lerp, mix, rand, seeded } from './util';

type G = CanvasRenderingContext2D;
type Filling = 'ruskie' | 'kapusta';

const COUNT = 6;
const DOUGH: RGB = hex('#f3e6c9');
const FILL: Record<Filling, { base: RGB; fleck: string; name: string }> = {
  ruskie: { base: hex('#ecd08a'), fleck: '#6b5a40', name: 'Ruskie' },
  kapusta: { base: hex('#8f8440'), fleck: '#3b2a17', name: 'Kapusta z grzybami' },
};

interface State {
  thickness: number;
  rollScore: number;
  filling: Filling;
  fills: number[];
  seals: number[];
  burst: boolean[];
  delays: number[];
}

// ---------- shared drawings ----------

function blob(g: G, cx: number, cy: number, r: number, rough: number, seed: number, sy = 1): void {
  g.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const n = Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 7 + seed * 2.1) * 0.3 + Math.sin(a * 13 + seed * 3.7) * 0.2;
    const rr = r * (1 + rough * n);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * sy;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

function fillingMound(g: G, x: number, y: number, r: number, f: Filling, seed: number): void {
  const c = FILL[f];
  blob(g, x, y, r, 0.12, seed);
  const grad = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r);
  grad.addColorStop(0, css(mix(c.base, [255, 255, 255], 0.35)));
  grad.addColorStop(1, css(mix(c.base, [0, 0, 0], 0.18)));
  g.fillStyle = grad;
  g.fill();
  const rnd = seeded(seed * 1000);
  g.fillStyle = c.fleck;
  for (let i = 0; i < r * 0.9; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * r * 0.85;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + rnd() * 1.4, 0.8 + rnd(), rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
}

interface PierogOpts {
  fill: Filling;
  seal?: number;
  cooked?: number;
  burst?: boolean;
  alpha?: number;
  over?: number;
}

/** A small finished pieróg: a half-moon with a crimped edge. */
function pierog(g: G, x: number, y: number, r: number, rot: number, o: PierogOpts): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.globalAlpha = o.alpha ?? 1;
  const swell = 1 + (o.over ?? 0) * 0.12;
  g.scale(swell, swell);
  const cooked = o.cooked ?? 0;
  const base = mix(DOUGH, hex('#fbf3e3'), cooked);
  const pale = mix(base, hex('#e9e4da'), o.over ?? 0);
  const cy = r * 0.35;
  if (o.burst) {
    g.fillStyle = css(FILL[o.fill].base, 0.9);
    g.beginPath();
    g.ellipse(r * 0.1, cy - r * 0.35, r * 0.75, r * 0.4, 0.2, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  if (o.burst) {
    g.moveTo(-r, cy);
    g.arc(0, cy, r, Math.PI, Math.PI * 1.45);
    g.lineTo(r * 0.05, cy - r * 0.45);
    g.lineTo(r * 0.3, cy - r * 0.8);
    g.arc(0, cy, r, Math.PI * 1.6, Math.PI * 2);
  } else {
    g.arc(0, cy, r, Math.PI, Math.PI * 2);
  }
  g.closePath();
  const grad = g.createLinearGradient(0, cy - r, 0, cy);
  grad.addColorStop(0, css(mix(pale, [255, 255, 255], 0.35)));
  grad.addColorStop(1, css(mix(pale, [120, 90, 50], 0.18)));
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = 'rgba(140,95,45,0.45)';
  g.lineWidth = Math.max(1, r * 0.045);
  g.stroke();
  if (cooked > 0.3) {
    g.fillStyle = `rgba(255,255,255,${0.35 * cooked})`;
    g.beginPath();
    g.ellipse(-r * 0.3, cy - r * 0.55, r * 0.28, r * 0.1, -0.5, 0, Math.PI * 2);
    g.fill();
  }
  // crimp
  const seal = o.seal ?? 1;
  const n = 11;
  const gaps = Math.round((1 - seal) * n * 0.9);
  for (let i = 0; i < n; i++) {
    const a = Math.PI + ((i + 0.5) / n) * Math.PI;
    const px = Math.cos(a) * r * 0.86;
    const py = cy + Math.sin(a) * r * 0.86;
    const gap = !o.burst && i % 3 === 1 && i / 3 < gaps;
    if (gap) {
      g.fillStyle = css(FILL[o.fill].base);
      g.beginPath();
      g.arc(Math.cos(a) * r * 0.97, cy + Math.sin(a) * r * 0.97, r * 0.09, 0, Math.PI * 2);
      g.fill();
    } else {
      g.strokeStyle = 'rgba(150,110,60,0.45)';
      g.lineWidth = Math.max(1, r * 0.05);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(Math.cos(a) * r * 0.99, cy + Math.sin(a) * r * 0.99);
      g.stroke();
    }
  }
  g.restore();
}

function score(s: State): { total: number; parts: [string, string, number][] } {
  const fill = s.fills.reduce((a, f) => a + (1 - Math.min(1, Math.abs(f - 0.6) / 0.45)), 0) / COUNT;
  const seal = s.seals.reduce((a, v) => a + v, 0) / COUNT;
  const timing = (d: number): number => (d < 1 ? 0.6 + d * 0.4 : d <= 4 ? 1 : Math.max(0.25, 1 - (d - 4) * 0.15));
  const boil = s.delays.reduce((a, d, i) => a + (s.burst[i] ? 0 : timing(d)), 0) / COUNT;
  const bursts = s.burst.filter(Boolean).length;
  const total = 0.1 + 0.15 * s.rollScore + 0.15 * fill + 0.25 * seal + 0.35 * boil - 0.08 * bursts;
  const sealed = s.seals.filter((v) => v > 0.95).length;
  return {
    total,
    parts: [
      ['Dough', 'kneaded smooth', 1],
      ['Rolling', `${s.thickness.toFixed(1)} mm`, s.rollScore],
      ['Filling', FILL[s.filling].name, fill],
      ['Sealing', `${sealed}/${COUNT} fully pinched`, seal],
      ['Boiling', bursts ? `${bursts} burst` : 'none burst', boil],
    ],
  };
}

// ---------- steps ----------

function knead(): Step {
  const need = 2600;
  let work = 0;
  let last: Pt | null = null;
  let push = { x: 0, y: 0 };
  let folds = 0;
  let squash = 0;
  let puffWork = 0;
  const bits = new Bits();
  const cx = 200;
  const cy = 280;
  const p = (): number => clamp(work / need);
  return {
    title: 'Knead the dough',
    hint: 'Rub back and forth across the dough',
    tip: 'Flour, warm water, an egg… now push with the heel of your hand. Knead until it is soft like an earlobe.',
    down(pt) {
      last = pt;
    },
    move(pt) {
      if (!last) return;
      const d = dist(pt.x, pt.y, last.x, last.y);
      if (dist(pt.x, pt.y, cx, cy) < 150 && work < need) {
        work += d;
        puffWork += d;
        push.x = clamp(push.x + (pt.x - last.x) * 0.012, -1, 1);
        push.y = clamp(push.y + (pt.y - last.y) * 0.012, -1, 1);
        if (puffWork > 45) {
          puffWork = 0;
          bits.add({ x: pt.x, y: pt.y, kind: 'puff', size: 5, color: '#fffaf0', max: 0.7, vx: rand(-20, 20), vy: rand(-30, -10) });
        }
        const m = Math.floor(p() * 8);
        if (m > folds) {
          folds = m;
          squash = 1;
          sfx('thud');
        }
      }
      last = pt;
    },
    up() {
      last = null;
    },
    update(dt) {
      const k = Math.pow(0.04, dt);
      push = { x: push.x * k, y: push.y * k };
      squash = Math.max(0, squash - dt * 3.5);
      bits.update(dt);
    },
    draw(g, t) {
      const k = p();
      drawBoard(g, 30, 90, 340, 380, 1 - k * 0.7);
      const m = Math.hypot(push.x, push.y);
      const ang = Math.atan2(push.y, push.x);
      g.save();
      g.translate(cx + push.x * 16, cy + push.y * 16);
      g.rotate(ang);
      g.scale(1 + 0.2 * m + squash * 0.08, 1 - 0.14 * m - squash * 0.1);
      g.rotate(-ang);
      const r = 92 + k * 6;
      const rough = 0.13 * (1 - k) + 0.018;
      g.save();
      g.shadowColor = 'rgba(80,40,10,0.35)';
      g.shadowBlur = 16;
      g.shadowOffsetY = 8;
      blob(g, 0, 0, r, rough, folds * 1.7, 0.86);
      const col = mix(hex('#e6d6b4'), hex('#f7eedb'), k);
      const grad = g.createRadialGradient(-r * 0.3, -r * 0.35, 4, 0, 0, r * 1.1);
      grad.addColorStop(0, css(mix(col, [255, 255, 255], 0.4)));
      grad.addColorStop(1, css(mix(col, [150, 110, 60], 0.25)));
      g.fillStyle = grad;
      g.fill();
      g.restore();
      // lumps and dry flour that disappear as the dough comes together
      const rnd = seeded(11 + folds);
      for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2;
        const d = Math.sqrt(rnd()) * r * 0.75;
        g.fillStyle = `rgba(160,120,70,${0.25 * (1 - k)})`;
        g.beginPath();
        g.ellipse(Math.cos(a) * d, Math.sin(a) * d * 0.86, 6 + rnd() * 8, 4 + rnd() * 5, rnd() * 3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = `rgba(255,255,255,${0.55 * (1 - k)})`;
        g.beginPath();
        g.arc(Math.cos(a + 1) * d * 0.8, Math.sin(a + 1) * d * 0.7, 3 + rnd() * 6, 0, Math.PI * 2);
        g.fill();
      }
      // fold crease
      g.strokeStyle = `rgba(150,110,60,${0.35 * (1 - k * 0.6)})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(-r * 0.15, r * 0.25, r * 0.6, Math.PI * 1.15 + folds * 0.4, Math.PI * 1.55 + folds * 0.4);
      g.stroke();
      // gloss when smooth
      g.fillStyle = `rgba(255,255,255,${0.5 * k * k})`;
      g.beginPath();
      g.ellipse(-r * 0.35, -r * 0.38, r * 0.3, r * 0.12, -0.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
      bits.draw(g);
      if (work === 0) {
        // a little animated hand-swipe cue
        const s = Math.sin(t * 3);
        g.fillStyle = 'rgba(255,255,255,0.75)';
        g.beginPath();
        g.arc(cx + s * 70, cy + 40, 12, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.45)';
        g.lineWidth = 4;
        g.setLineDash([6, 8]);
        g.beginPath();
        g.moveTo(cx - 80, cy + 40);
        g.lineTo(cx + 80, cy + 40);
        g.stroke();
        g.setLineDash([]);
      }
    },
    progress: p,
    isDone: () => work >= need,
    doneTip: () => ['Smooth as silk! Now the rolling pin.', 'proud'],
  };
}

function sheetSize(th: number): { rx: number; ry: number } {
  const rx = 78 + ((8 - th) / 6) * 78;
  return { rx, ry: rx * 1.12 };
}

function holes(g: G, cx: number, cy: number, rx: number, ry: number, th: number): void {
  if (th >= 1.25) return;
  const n = Math.ceil((1.25 - th) * 14);
  const rnd = seeded(42);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 0.2 + rnd() * 0.65;
    const hx = cx + Math.cos(a) * rx * d;
    const hy = cy + Math.sin(a) * ry * d;
    g.fillStyle = '#c99558';
    blob(g, hx, hy, 6 + rnd() * 7, 0.35, i * 3);
    g.fill();
    g.strokeStyle = 'rgba(200,180,140,0.9)';
    g.lineWidth = 1.5;
    g.stroke();
  }
}

function drawSheet(g: G, cx: number, cy: number, th: number): { rx: number; ry: number } {
  const { rx, ry } = sheetSize(th);
  const thin = clamp((8 - th) / 7);
  g.save();
  g.shadowColor = 'rgba(80,40,10,0.3)';
  g.shadowBlur = 6 + th * 2;
  g.shadowOffsetY = 2 + th * 0.8;
  blob(g, cx, cy, rx, 0.035, 5, ry / rx);
  g.fillStyle = css(mix(hex('#efe1c2'), hex('#f8f0de'), thin), 1 - thin * 0.12);
  g.fill();
  g.restore();
  g.fillStyle = `rgba(255,255,255,${0.12 + 0.1 * thin})`;
  blob(g, cx - rx * 0.1, cy - ry * 0.12, rx * 0.6, 0.06, 9, ry / rx);
  g.fill();
  holes(g, cx, cy, rx, ry, th);
  return { rx, ry };
}

function roll(s: State): Step {
  let th = 8;
  let pinY = 455;
  let last: Pt | null = null;
  let spin = 0;
  let finished = false;
  const cx = 185;
  const cy = 275;
  const gaugeY = (mm: number): number => lerp(430, 130, mm / 8);
  return {
    title: 'Roll it thin',
    hint: 'Drag the rolling pin up and down over the dough',
    tip: 'Roll from the middle out. Thin, about 2 millimetres — but not so thin it tears!',
    down(p) {
      last = p;
      pinY = clamp(p.y, 110, 470);
    },
    move(p) {
      if (!last || finished) return;
      const d = Math.abs(p.y - last.y) + Math.abs(p.x - last.x) * 0.3;
      pinY = clamp(p.y, 110, 470);
      spin += (p.y - last.y) * 0.08;
      const { ry } = sheetSize(th);
      if (Math.abs(pinY - cy) < ry + 10) {
        th = Math.max(0.6, th - d * 0.0021 * clamp(th / 4, 0.32, 1));
        if (d > 2) sfx('roll');
      }
      last = p;
    },
    up() {
      last = null;
    },
    draw(g) {
      drawBoard(g, 20, 80, 320, 400, 0.6);
      drawSheet(g, cx, cy, th);
      // rolling pin
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.35)';
      g.shadowBlur = 10;
      g.shadowOffsetY = 6;
      g.fillStyle = '#b77a3f';
      roundRect(g, 10, pinY - 8, 40, 16, 8);
      g.fill();
      roundRect(g, 320, pinY - 8, 40, 16, 8);
      g.fill();
      const body = g.createLinearGradient(0, pinY - 16, 0, pinY + 16);
      body.addColorStop(0, '#f0c48a');
      body.addColorStop(0.45, '#d89c5c');
      body.addColorStop(1, '#94592a');
      g.fillStyle = body;
      roundRect(g, 46, pinY - 16, 278, 32, 10);
      g.fill();
      g.restore();
      g.save();
      roundRect(g, 46, pinY - 16, 278, 32, 10);
      g.clip();
      g.strokeStyle = 'rgba(110,60,20,0.25)';
      g.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const yy = pinY - 16 + ((((i * 8 + spin) % 64) + 64) % 64) / 2;
        g.beginPath();
        g.moveTo(46, yy);
        g.lineTo(324, yy);
        g.stroke();
      }
      g.restore();
      // thickness gauge
      g.fillStyle = 'rgba(20,10,5,0.65)';
      roundRect(g, 352, 112, 40, 336, 12);
      g.fill();
      g.fillStyle = 'rgba(90,200,110,0.55)';
      g.fillRect(358, gaugeY(2.5), 28, gaugeY(1.5) - gaugeY(2.5));
      g.fillStyle = 'rgba(230,80,60,0.45)';
      g.fillRect(358, gaugeY(1.2), 28, gaugeY(0) - gaugeY(1.2));
      g.fillStyle = C.cream;
      g.font = '700 11px system-ui';
      g.textAlign = 'center';
      for (const mm of [0, 2, 4, 6, 8]) g.fillText(`${mm}`, 372, gaugeY(mm) + 4);
      const my = gaugeY(th);
      const good = th >= 1.5 && th <= 2.5;
      g.fillStyle = good ? '#7be08b' : th < 1.2 ? '#ff7a6a' : C.gold;
      g.beginPath();
      g.moveTo(352, my);
      g.lineTo(340, my - 8);
      g.lineTo(340, my + 8);
      g.fill();
      g.fillStyle = C.cream;
      g.font = '700 13px system-ui';
      g.fillText(`${th.toFixed(1)} mm`, 372, 104);
    },
    progress: () => clamp((8 - th) / 6),
    isDone: () => finished,
    actions: () => [
      {
        label: 'Thin enough ✓',
        enabled: () => th <= 4 && !finished,
        run: () => {
          finished = true;
          s.thickness = th;
          const tear = th < 1.25 ? (1.25 - th) * 0.8 : 0;
          s.rollScore = clamp(1 - Math.max(0, Math.abs(th - 2) - 0.5) / 1.5 - tear);
          host.refresh();
        },
      },
    ],
    doneTip: (): [string, Mood] =>
      th > 2.6
        ? ['Hm, a bit thick. They will be chewy, but grandpa won’t complain.', 'hmm']
        : th < 1.25
          ? ['Oj, too thin, it tore! Patch it with your thumb, we go on.', 'sigh']
          : ['Perfect. You could almost read the newspaper through it.', 'proud'],
  };
}

function cut(s: State): Step {
  const R = 36;
  const cx = 200;
  const cy = 280;
  const cuts: { x: number; y: number; age: number }[] = [];
  let ghost: Pt | null = null;
  let shake = 0;
  let lastWarn = 0;
  let doneAge = 0;
  const bits = new Bits();
  const valid = (p: Pt): boolean => {
    const { rx, ry } = sheetSize(s.thickness);
    return inEllipse(p.x, p.y, cx, cy, rx - R + 4, ry - R + 4) && cuts.every((c) => dist(c.x, c.y, p.x, p.y) > 2 * R - 2);
  };
  return {
    title: 'Cut circles with a glass',
    hint: 'Tap the dough to press the glass. Six circles, close together',
    tip: 'A glass, upside down — that is all you need. Press close together, no waste!',
    down(p) {
      ghost = p;
    },
    move(p) {
      ghost = p;
    },
    up(p) {
      ghost = null;
      if (cuts.length >= COUNT) return;
      if (valid(p)) {
        cuts.push({ x: p.x, y: p.y, age: 0 });
        sfx('cut');
        for (let i = 0; i < 6; i++) {
          const a = rand(0, Math.PI * 2);
          bits.add({ x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R, kind: 'puff', size: 4, color: '#fffaf0', max: 0.6, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 });
        }
      } else {
        shake = 0.4;
        sfx('click');
        if (performance.now() - lastWarn > 3000) {
          lastWarn = performance.now();
          const { rx, ry } = sheetSize(s.thickness);
          host.say(inEllipse(p.x, p.y, cx, cy, rx - R + 4, ry - R + 4) ? 'Not on top of another one, kochanie.' : 'Not over the edge! The glass must sit on the dough.', 'hmm');
        }
      }
    },
    update(dt) {
      shake = Math.max(0, shake - dt);
      for (const c of cuts) c.age += dt;
      if (cuts.length >= COUNT) doneAge += dt;
      bits.update(dt);
    },
    draw(g, t) {
      drawBoard(g, 20, 80, 360, 400, 0.6);
      drawSheet(g, cx, cy, s.thickness);
      const done = cuts.length >= COUNT;
      for (const c of cuts) {
        const lift = done ? easeOut(doneAge / 0.4) : 0;
        g.save();
        if (done) {
          g.shadowColor = 'rgba(80,40,10,0.35)';
          g.shadowBlur = 6 * lift;
          g.shadowOffsetY = 3 * lift;
        }
        g.fillStyle = css(mix(DOUGH, [255, 255, 255], 0.25));
        g.beginPath();
        g.arc(c.x, c.y, R - 1, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.strokeStyle = 'rgba(120,80,40,0.5)';
        g.lineWidth = 2.2;
        g.beginPath();
        g.arc(c.x, c.y, R, 0, Math.PI * 2);
        g.stroke();
        if (c.age < 0.25) {
          const k = c.age / 0.25;
          g.strokeStyle = `rgba(220,240,255,${0.8 * (1 - k)})`;
          g.lineWidth = 5;
          g.beginPath();
          g.arc(c.x, c.y, R + 2 + k * 6, 0, Math.PI * 2);
          g.stroke();
        }
      }
      bits.draw(g);
      if (ghost && !done) {
        const ok = valid(ghost);
        const sx = shake > 0 ? Math.sin(t * 60) * 4 * shake : 0;
        g.save();
        g.translate(ghost.x + sx, ghost.y - 4);
        g.fillStyle = ok ? 'rgba(210,235,255,0.25)' : 'rgba(255,120,110,0.25)';
        g.beginPath();
        g.arc(0, 0, R + 3, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = ok ? 'rgba(235,248,255,0.95)' : 'rgba(255,140,120,0.95)';
        g.lineWidth = 5;
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.8)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, R - 6, Math.PI * 1.1, Math.PI * 1.5);
        g.stroke();
        g.restore();
      }
      g.fillStyle = C.cream;
      g.font = '700 16px Georgia, serif';
      g.textAlign = 'left';
      g.fillText(`${cuts.length} / ${COUNT}`, 30, 70);
    },
    progress: () => cuts.length / COUNT,
    isDone: () => cuts.length >= COUNT,
    doneTip: () => ['Six beautiful circles. Now — what goes inside?', 'smile'],
  };
}

const SPOTS = [0, 1, 2, 3, 4, 5].map((i) => ({ x: i % 2 ? 282 : 118, y: 112 + Math.floor(i / 2) * 118 }));

function fill(s: State): Step {
  const R = 52;
  let chosen = false;
  let holding = -1;
  let lastSay = 0;
  const bits = new Bits();
  const choose = (f: Filling): void => {
    s.filling = f;
    chosen = true;
    sfx('plop');
    host.say(f === 'ruskie' ? 'Ruskie! Potato, twaróg, fried onion, lots of pepper.' : 'Kapusta z grzybami — sauerkraut and forest mushrooms, the real Wigilia one.', 'smile');
    host.refresh();
  };
  const release = (): void => {
    if (holding < 0) return;
    const a = s.fills[holding] ?? 0;
    sfx('plop');
    if (performance.now() - lastSay > 2500) {
      if (a > 0.85) {
        host.say('Too much! It will never close, and then — boom in the pot.', 'hmm');
        lastSay = performance.now();
      } else if (a < 0.3) {
        host.say('So stingy? A little more, kochanie.', 'hmm');
        lastSay = performance.now();
      }
    }
    holding = -1;
  };
  return {
    title: 'Spoon in the filling',
    hint: 'Pick a filling, then press and hold on each circle',
    tip: 'Choose: ruskie or kapusta z grzybami? Then a heaped teaspoon each — and keep the edge clean.',
    down(p) {
      if (!chosen) {
        if (dist(p.x, p.y, 110, 290) < 85) choose('ruskie');
        else if (dist(p.x, p.y, 290, 290) < 85) choose('kapusta');
        return;
      }
      holding = SPOTS.findIndex((c) => dist(c.x, c.y, p.x, p.y) < R + 6);
    },
    up() {
      release();
    },
    update(dt) {
      bits.update(dt);
      if (holding >= 0) {
        s.fills[holding] = Math.min(1.25, (s.fills[holding] ?? 0) + dt * 0.55);
        const c = SPOTS[holding]!;
        if (Math.random() < dt * 30) {
          bits.add({ x: c.x + rand(-8, 8), y: c.y - 46, vy: 120, grav: 400, kind: 'dot', size: rand(2, 3.5), color: css(FILL[s.filling].base), max: 0.15 });
        }
        if ((s.fills[holding] ?? 0) >= 1.25) release();
      }
    },
    draw(g, t) {
      drawBoard(g, 20, 40, 360, 440, 0.5);
      if (!chosen) {
        for (const [f, x] of [['ruskie', 110], ['kapusta', 290]] as const) {
          g.fillStyle = '#fbf8f1';
          g.beginPath();
          g.ellipse(x, 290, 78, 62, 0, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#2b4f9e';
          g.lineWidth = 4;
          g.stroke();
          fillingMound(g, x, 288, 52 + Math.sin(t * 2 + x) * 1.5, f, x);
          g.fillStyle = C.ink;
          g.font = '700 15px Georgia, serif';
          g.textAlign = 'center';
          g.fillText(FILL[f].name, x, 378);
          if (f === 'kapusta') {
            g.font = '500 12px system-ui';
            g.fillText('sauerkraut & mushrooms', x, 395);
          } else {
            g.font = '500 12px system-ui';
            g.fillText('potato & twaróg', x, 395);
          }
        }
        return;
      }
      SPOTS.forEach((c, i) => {
        g.fillStyle = css(mix(DOUGH, [255, 255, 255], 0.25));
        g.beginPath();
        g.arc(c.x, c.y, R, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(150,110,60,0.35)';
        g.lineWidth = 1.5;
        g.stroke();
        const a = s.fills[i] ?? 0;
        if (a < 0.05) {
          g.setLineDash([4, 5]);
          g.strokeStyle = 'rgba(120,80,40,0.35)';
          g.beginPath();
          g.arc(c.x, c.y, 8 + 0.6 * 38, 0, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);
        } else {
          fillingMound(g, c.x, c.y, 8 + a * 38, s.filling, i + 1);
        }
        if (a > 0.85) {
          g.strokeStyle = `rgba(220,60,50,${0.6 + 0.3 * Math.sin(t * 8)})`;
          g.lineWidth = 3;
          g.beginPath();
          g.arc(c.x, c.y, R + 4, 0, Math.PI * 2);
          g.stroke();
        }
      });
      if (holding >= 0) {
        const c = SPOTS[holding]!;
        g.save();
        g.translate(c.x + 18, c.y - 54);
        g.rotate(0.5 + Math.sin(t * 20) * 0.05);
        g.fillStyle = '#c8ccd2';
        g.beginPath();
        g.ellipse(-14, 0, 15, 9, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = css(FILL[s.filling].base);
        g.beginPath();
        g.ellipse(-14, -2, 11, 6, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#a7adb5';
        roundRect(g, 0, -3, 46, 6, 3);
        g.fill();
        g.restore();
      }
      bits.draw(g);
    },
    progress: () => (chosen ? s.fills.filter((a) => a >= 0.2).length / COUNT : 0),
    isDone: () => chosen && s.fills.every((a) => a >= 0.2) && holding < 0,
    actions: () =>
      chosen
        ? []
        : [
            { label: 'Ruskie', run: () => choose('ruskie') },
            { label: 'Kapusta z grzybami', run: () => choose('kapusta') },
          ],
    doneTip: (): [string, Mood] => {
      const over = s.fills.filter((a) => a > 0.85).length;
      return over ? [over === 1 ? 'One is a bit too full. Pinch it carefully!' : `${over} are a bit too full. Pinch them carefully!`, 'hmm'] : ['Good, clean edges. Now fold and pinch.', 'smile'];
    },
  };
}

function pinch(s: State): Step {
  const N = 26;
  const cx = 200;
  const cy = 330;
  const r = 140;
  let i = 0;
  let sealed: boolean[] = [];
  let blocked: boolean[] = [];
  let anim = -1;
  let fold = 0;
  let lastSay = 0;
  const bits = new Bits();
  const segPt = (k: number, rr = r - 12): Pt => {
    const a = Math.PI + ((k + 0.5) / N) * Math.PI;
    return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr };
  };
  const setup = (): void => {
    sealed = Array.from({ length: N }, () => false);
    const extra = Math.max(0, Math.round(((s.fills[i] ?? 0) - 0.85) * 22));
    const rnd = seeded(i * 31 + 7);
    blocked = Array.from({ length: N }, () => false);
    for (let k = 0; k < extra; k++) blocked[Math.floor(6 + rnd() * (N - 12))] = true;
    fold = 0;
  };
  const coverage = (): number => sealed.filter(Boolean).length / N;
  const commit = (): void => {
    if (anim >= 0 || i >= COUNT) return;
    s.seals[i] = coverage();
    if (coverage() < 0.95 && performance.now() - lastSay > 2500) {
      lastSay = performance.now();
      host.say('Gaps… in the pot it will open, you will see.', 'hmm');
    }
    anim = 0;
    sfx('whoosh');
  };
  setup();
  return {
    title: 'Fold and pinch the edges',
    hint: 'Swipe along the curved edge to pinch it shut',
    tip: 'Fold in half, then pinch, pinch, pinch all along the edge. No holes — or it bursts!',
    move(p) {
      if (anim >= 0 || i >= COUNT || fold < 1) return;
      for (let k = 0; k < N; k++) {
        if (sealed[k] || blocked[k]) continue;
        const q = segPt(k);
        if (dist(p.x, p.y, q.x, q.y) < 28) {
          sealed[k] = true;
          sfx('crimp');
          bits.add({ x: q.x, y: q.y, kind: 'puff', size: 3, color: '#fffaf0', max: 0.4, vy: -20 });
        }
      }
      if (sealed.every((v, k) => v || blocked[k]) && !blocked.some(Boolean)) {
        for (let k = 0; k < 6; k++) bits.add({ x: cx + rand(-r, r), y: cy - rand(20, r), kind: 'spark', size: 7, color: '#ffe9a8', max: 0.7 });
        commit();
      }
    },
    up() {
      if (anim < 0 && i < COUNT && sealed.some(Boolean) && blocked.some(Boolean) && sealed.every((v, k) => v || blocked[k])) commit();
    },
    update(dt) {
      bits.update(dt);
      fold = Math.min(1, fold + dt * 2.5);
      if (anim >= 0) {
        anim += dt / 0.45;
        if (anim >= 1) {
          anim = -1;
          i += 1;
          if (i < COUNT) setup();
          host.refresh();
        }
      }
    },
    draw(g, t) {
      drawBoard(g, 20, 120, 360, 390, 0.5);
      // tray of finished ones
      for (let k = 0; k < COUNT; k++) {
        const x = 72 + k * 51;
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.beginPath();
        g.ellipse(x, 474, 22, 10, 0, 0, Math.PI * 2);
        g.fill();
        if (k < i) pierog(g, x, 470, 22, 0, { fill: s.filling, seal: s.seals[k] ?? 0 });
      }
      if (i >= COUNT) return;
      const k = anim < 0 ? 0 : easeInOut(anim);
      const tx = 72 + i * 51;
      g.save();
      g.translate(lerp(cx, tx, k), lerp(cy, 470 - 22 * 0.35, k));
      const sc = lerp(1, 22 / r, k);
      g.scale(sc, sc);
      g.translate(-cx, -cy);
      const f = easeOut(fold);
      // the fold: the top half swings down over the filling
      g.save();
      g.shadowColor = 'rgba(80,40,10,0.35)';
      g.shadowBlur = 14;
      g.shadowOffsetY = 8;
      g.beginPath();
      g.ellipse(cx, cy, r, r * f, 0, Math.PI, Math.PI * 2);
      g.closePath();
      const grad = g.createLinearGradient(0, cy - r, 0, cy);
      grad.addColorStop(0, css(mix(DOUGH, [255, 255, 255], 0.35)));
      grad.addColorStop(1, css(mix(DOUGH, [140, 100, 50], 0.15)));
      g.fillStyle = grad;
      g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(150,105,55,0.35)';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
      // filling bump under the dough
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.ellipse(cx - 20, cy - r * 0.45 * f, r * 0.45, r * 0.2 * f, -0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(150,110,60,0.12)';
      g.beginPath();
      g.ellipse(cx, cy - 10, r * 0.75, r * 0.15, 0, Math.PI, Math.PI * 2);
      g.fill();
      if (fold >= 1) {
        for (let n = 0; n < N; n++) {
          const a0 = Math.PI + (n / N) * Math.PI;
          const a1 = Math.PI + ((n + 1) / N) * Math.PI;
          const am = (a0 + a1) / 2;
          if (sealed[n]) {
            // crimp: little ridges and a scalloped edge
            g.fillStyle = css(mix(DOUGH, [255, 255, 255], 0.3));
            g.beginPath();
            g.arc(cx + Math.cos(am) * (r - 1), cy + Math.sin(am) * (r - 1), 9, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = 'rgba(150,105,55,0.6)';
            g.lineWidth = 2.5;
            g.beginPath();
            g.moveTo(cx + Math.cos(a0 + 0.02) * (r - 22), cy + Math.sin(a0 + 0.02) * (r - 22));
            g.lineTo(cx + Math.cos(a1 - 0.02) * (r + 4), cy + Math.sin(a1 - 0.02) * (r + 4));
            g.stroke();
          } else if (blocked[n]) {
            fillingMound(g, cx + Math.cos(am) * (r + 2), cy + Math.sin(am) * (r + 2), 10, s.filling, n + 3);
          } else {
            // open seam with filling peeking out
            g.strokeStyle = 'rgba(110,70,30,0.55)';
            g.lineWidth = 2;
            g.beginPath();
            g.arc(cx, cy, r - 6, a0, a1);
            g.stroke();
            g.fillStyle = css(FILL[s.filling].base, 0.85);
            g.beginPath();
            g.arc(cx + Math.cos(am) * (r - 6), cy + Math.sin(am) * (r - 6), 3, 0, Math.PI * 2);
            g.fill();
          }
        }
        if (!sealed.some(Boolean) && anim < 0) {
          g.strokeStyle = `rgba(255,255,255,${0.5 + 0.3 * Math.sin(t * 4)})`;
          g.lineWidth = 5;
          g.setLineDash([2, 14]);
          g.lineDashOffset = -t * 40;
          g.beginPath();
          g.arc(cx, cy, r - 12, Math.PI, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);
        }
      }
      g.restore();
      bits.draw(g);
      g.fillStyle = C.cream;
      g.font = '700 16px Georgia, serif';
      g.textAlign = 'left';
      g.fillText(`Pieróg ${i + 1} of ${COUNT}`, 26, 104);
      g.textAlign = 'right';
      g.fillText(`${Math.round(coverage() * 100)}% sealed`, 374, 104);
    },
    progress: () => (i + (i < COUNT ? coverage() : 0)) / COUNT,
    isDone: () => i >= COUNT,
    actions: () =>
      i >= COUNT
        ? []
        : [{ label: blocked.some(Boolean) ? 'Done with this one →' : 'Next pieróg →', enabled: () => anim < 0 && sealed.some(Boolean), run: commit }],
    doneTip: (): [string, Mood] =>
      s.seals.every((v) => v > 0.95) ? ['All sealed tight. Like little purses!', 'proud'] : ['Some have gaps… we will see what the water says.', 'hmm'],
  };
}

interface InPot {
  k: number;
  x: number;
  y: number;
  t: number;
  floatAt: number;
  burstAt: number;
  burst: boolean;
  scooped: boolean;
  fly: number;
  rot: number;
}

function boil(s: State): Step {
  const pot = { cx: 200, cy: 272, rx: 150, depth: 118 };
  let heat = 0;
  let temp = 18;
  let cloud = 0;
  let boiled = false;
  const inTray = Array.from({ length: COUNT }, () => true);
  const inPot: InPot[] = [];
  const plate: number[] = [];
  const flying: { k: number; t: number; x: number; y: number }[] = [];
  const steam = new Steam();
  const bubbles = new Bubbles();
  const bits = new Bits();
  let lastSay = 0;
  const water: RGB = [196, 214, 214];
  const surf = potSurface({ ...pot, liquid: water, heat: 0, t: 0, level: 0.25 });
  const trayPos = (k: number): Pt => ({ x: 64 + k * 54, y: 88 });
  const say = (text: string, mood: Mood): void => {
    if (performance.now() - lastSay > 2200) {
      lastSay = performance.now();
      host.say(text, mood);
    }
  };
  const liquid = (): RGB => mix(water, mix(FILL[s.filling].base, [230, 225, 210], 0.4), cloud);
  return {
    title: 'Boil until they float',
    hint: 'Light the burner. When it boils, tap pierogi to drop them in; tap floating ones to scoop',
    tip: 'Big pot, salted water, a rolling boil. In they go, and when they float — one minute, then out!',
    down(p) {
      if (boiled && temp >= 85) {
        const k = inTray.findIndex((v, n) => v && dist(p.x, p.y, trayPos(n).x, trayPos(n).y) < 30);
        if (k >= 0) {
          inTray[k] = false;
          flying.push({ k, t: 0, ...trayPos(k) });
          sfx('whoosh');
          return;
        }
      } else if (inTray.some(Boolean) && p.y < 130) {
        say(heat ? 'Wait until it really boils, or they stick!' : 'First the fire, kochanie — the button below.', 'hmm');
        return;
      }
      let best: InPot | null = null;
      for (const q of inPot) {
        if (q.scooped || q.t < q.floatAt) continue;
        if (dist(p.x, p.y, q.x, q.y) < 34 && (!best || dist(p.x, p.y, q.x, q.y) < dist(p.x, p.y, best.x, best.y))) best = q;
      }
      if (best) {
        best.scooped = true;
        s.delays[best.k] = best.t - best.floatAt;
        s.burst[best.k] = best.burst;
        plate.push(best.k);
        sfx('plop');
        const d = best.t - best.floatAt;
        if (best.burst) say('This one burst… the dog will be happy.', 'sigh');
        else if (d < 1) say('Quick! A moment more next time.', 'hmm');
        else if (d > 5) say('A bit long — soft and swollen.', 'hmm');
      } else if (inPot.some((q) => !q.scooped && q.t < q.floatAt) && p.y > 200 && p.y < 380) {
        say('Not yet — wait until it floats up.', 'hmm');
      }
    },
    update(dt, t) {
      temp = Math.min(100, Math.max(18, temp + (heat ? 14 : -3) * dt));
      if (temp >= 99.5 && !boiled) {
        boiled = true;
        say('It boils! Now, one by one — tap them in.', 'smile');
        sfx('ding');
      }
      const boiling = clamp((temp - 70) / 30);
      bubbles.update(dt, surf.lx, surf.ly, surf.lrx, surf.lry, boiling * boiling * 30, () => {
        if (Math.random() < 0.25) sfx('bubble');
      });
      steam.update(dt, pot.cx, pot.cy - 6, pot.rx * 0.7, clamp((temp - 45) / 55) * 16);
      bits.update(dt);
      for (const f of flying) {
        f.t += dt / 0.4;
        if (f.t >= 1) {
          const slot = inPot.length;
          const a = (slot / COUNT) * Math.PI * 2 + rand(-0.2, 0.2);
          const d = slot === COUNT - 1 ? 0.05 : 0.62;
          const x = surf.lx + Math.cos(a) * surf.lrx * d;
          const y = surf.ly + Math.sin(a) * surf.lry * d * 0.8;
          const willBurst = (s.seals[f.k] ?? 0) < 0.8 || (s.fills[f.k] ?? 0) > 1.05;
          inPot.push({ k: f.k, x, y, t: 0, floatAt: rand(4.5, 6.5), burstAt: willBurst ? rand(2.2, 3.6) : 99, burst: false, scooped: false, fly: 0, rot: rand(-0.6, 0.6) });
          temp -= 4;
          if (inPot.length === 2) say('See? The water calms down when they go in. It comes back.', 'smile');
          sfx('plop');
          for (let i = 0; i < 9; i++) {
            bits.add({ x, y, vx: rand(-70, 70), vy: rand(-140, -60), grav: 420, size: rand(1.5, 3), color: 'rgba(220,240,255,0.9)', max: 0.5 });
          }
        }
      }
      for (let i = flying.length - 1; i >= 0; i--) if ((flying[i]?.t ?? 0) >= 1) flying.splice(i, 1);
      for (const q of inPot) {
        if (q.scooped) {
          q.fly = Math.min(1, q.fly + dt / 0.45);
          continue;
        }
        q.t += dt * (temp > 90 ? 1 : 0.4);
        q.x += Math.sin(t * 1.3 + q.k) * dt * 6;
        if (!q.burst && q.t >= q.burstAt) {
          q.burst = true;
          cloud = Math.min(0.6, cloud + 0.15);
          sfx('burst');
          say('Oj! One burst open. The edge was not pinched.', 'sigh');
          for (let i = 0; i < 20; i++) {
            bits.add({ x: q.x, y: q.y, vx: rand(-25, 25), vy: rand(-12, 12), kind: 'puff', size: rand(4, 8), color: css(FILL[s.filling].base), max: rand(1.5, 2.5) });
          }
        }
        if (q.t >= q.floatAt && q.t - dt < q.floatAt) sfx('bubble');
      }
    },
    draw(g, t) {
      const liq = liquid();
      // tray
      drawBoard(g, 26, 52, 348, 72, 0.4);
      inTray.forEach((v, k) => {
        if (v) pierog(g, trayPos(k).x, trayPos(k).y, 22, 0, { fill: s.filling, seal: s.seals[k] ?? 0 });
      });
      drawPot(g, {
        ...pot,
        liquid: liq,
        heat,
        t,
        contents: (c) => {
          for (const q of inPot) {
            if (q.scooped) continue;
            const floating = q.t >= q.floatAt;
            const rise = clamp((q.t - q.floatAt) / 0.6 + 1);
            const sunk = !floating || rise < 1;
            const bob = floating ? Math.sin(t * 3 + q.k) * 2 : 0;
            const over = floating ? clamp((q.t - q.floatAt - 5) / 5) : 0;
            pierog(c, q.x, q.y + bob + (sunk ? 6 : 0), sunk ? 20 : 25, q.rot, {
              fill: s.filling,
              seal: s.seals[q.k] ?? 0,
              cooked: clamp(q.t / q.floatAt),
              burst: q.burst,
              alpha: sunk ? 0.35 + 0.65 * clamp((q.t - q.floatAt + 0.6) / 0.6) : 1,
              over,
            });
            if (sunk) {
              c.fillStyle = css(liq, 0.45);
              c.beginPath();
              c.ellipse(q.x, q.y + 8, 24, 12, 0, 0, Math.PI * 2);
              c.fill();
            }
          }
          bubbles.draw(c, liq);
        },
      });
      bits.draw(g);
      // timer rings above floating pierogi
      for (const q of inPot) {
        if (q.scooped || q.t < q.floatAt) continue;
        const e = q.t - q.floatAt;
        const col = q.burst ? '#b0a090' : e < 1 ? '#ffd35a' : e <= 4 ? '#6fe07f' : e <= 7 ? '#ffa040' : '#ff5a4a';
        const k = q.burst ? 1 : Math.min(1, e / 4);
        g.lineWidth = 6;
        g.strokeStyle = 'rgba(0,0,0,0.45)';
        g.beginPath();
        g.arc(q.x, q.y - 36, 12, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = col;
        g.beginPath();
        g.arc(q.x, q.y - 36, 12, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
        g.stroke();
        if (!q.burst && e >= 1 && e <= 4) {
          g.fillStyle = col;
          g.beginPath();
          g.arc(q.x, q.y - 36, 4 + Math.sin(t * 8), 0, Math.PI * 2);
          g.fill();
        }
      }
      steam.draw(g);
      // thermometer
      g.fillStyle = 'rgba(20,10,5,0.7)';
      roundRect(g, 14, 150, 52, 34, 10);
      g.fill();
      g.fillStyle = boiled ? '#7be08b' : C.cream;
      g.font = '700 16px system-ui';
      g.textAlign = 'center';
      g.fillText(`${Math.round(temp)}°`, 40, 173);
      // plate
      drawPlate(g, 200, 488, 120, 34);
      plate.forEach((k, n) => {
        const q = inPot.find((p) => p.k === k);
        const px = 136 + (n % 3) * 64 + (n >= 3 ? 30 : 0);
        const py = 474 + (n >= 3 ? 16 : 0);
        const fly = q ? easeOut(q.fly) : 1;
        const x = q ? lerp(q.x, px, fly) : px;
        const y = q ? lerp(q.y, py, fly) - Math.sin(fly * Math.PI) * 60 : py;
        pierog(g, x, y, 24, -0.1 + n * 0.07, {
          fill: s.filling,
          seal: s.seals[k] ?? 0,
          cooked: 1,
          burst: s.burst[k] ?? false,
          over: clamp(((s.delays[k] ?? 0) - 5) / 5),
        });
      });
      for (const f of flying) {
        const k = easeInOut(f.t);
        const x = lerp(f.x, surf.lx + (f.k - 2.5) * 30, k);
        const y = lerp(f.y, surf.ly, k) - Math.sin(k * Math.PI) * 50;
        pierog(g, x, y, 22, f.t * 4, { fill: s.filling, seal: s.seals[f.k] ?? 0 });
      }
    },
    progress: () => plate.length / COUNT,
    isDone: () => plate.length >= COUNT && inPot.every((q) => q.fly >= 1),
    actions: () => (plate.length >= COUNT ? [] : [
      {
        label: heat ? '🔥 Burner on' : '🔥 Light the burner',
        enabled: () => heat === 0,
        run: () => {
          heat = 1;
          sfx('whoosh');
          host.refresh();
        },
      },
    ]),
    doneTip: () => ['All out! A little butter, fried onion on top…', 'smile'],
  };
}

function verdict(s: State): Step {
  let age = 0;
  let shown = 0;
  let parts: [string, string, number][] = [];
  let spoons = 1;
  const steam = new Steam();
  const onions = seeded(5);
  const onionBits = Array.from({ length: 26 }, () => ({ x: (onions() - 0.5) * 190, y: (onions() - 0.5) * 50, r: onions() * 3 }));
  return {
    title: 'Babcia tastes',
    hint: '',
    tip: 'Let me taste…',
    tipMood: 'hmm',
    final: true,
    enter() {
      const result = score(s);
      parts = result.parts;
      spoons = clamp(Math.round(result.total * 5), 1, 5);
      host.finishDish('pierogi', spoons);
    },
    update(dt) {
      age += dt;
      steam.update(dt, 200, 225, 80, 7);
      const n = Math.min(5, Math.floor((age - 0.6) / 0.45) + 1);
      if (age > 0.6 && n > shown) {
        shown = n;
        if (shown <= spoons) sfx('spoon');
        if (shown === 5) {
          const worst = parts.slice(1).reduce((a, b) => (b[2] < a[2] ? b : a));
          const bursts = s.burst.filter(Boolean).length;
          const line: [string, Mood] = bursts && spoons >= 3
            ? [`${bursts === 1 ? 'One' : bursts === 2 ? 'Two' : bursts} burst in the pot — pinch the edges all the way round. But the taste… good.`, 'hmm']
            :
            spoons >= 5
              ? ['Mmm… just like my mother’s. Next year you cook Wigilia!', 'proud']
              : spoons === 4
                ? [`Very good! Only the ${worst[0].toLowerCase()} — a little more care.`, 'smile']
                : spoons === 3
                  ? [`Edible. Grandpa will eat them all anyway. Watch the ${worst[0].toLowerCase()}.`, 'hmm']
                  : spoons === 2
                    ? ['Oj… the dough fought you. We try again?', 'sigh']
                    : ['Well… the dog is happy.', 'sigh'];
          host.say(line[0], line[1]);
          if (spoons >= 4) sfx('ding');
        }
      }
    },
    draw(g, t) {
      g.fillStyle = 'rgba(20,10,5,0.45)';
      roundRect(g, 20, 14, 360, 92, 16);
      g.fill();
      for (let i = 0; i < 5; i++) {
        const pop = shown > i ? 1 + Math.max(0, 0.4 - (age - 0.6 - i * 0.45)) : 0.8;
        drawSpoon(g, 80 + i * 60, 66, 1.6, shown > i && i < spoons, pop);
      }
      g.save();
      g.translate(200, 235);
      g.scale(0.86, 0.86);
      g.translate(-200, -330);
      drawPlate(g, 200, 330, 175, 80);
      const keep = [0, 1, 2, 3, 4, 5];
      keep.forEach((k, n) => {
        const x = 200 + ((n % 3) - 1) * 70 + (n >= 3 ? 30 : -10);
        const y = 312 + (n >= 3 ? 34 : 0);
        pierog(g, x, y, 42, -0.15 + n * 0.08, { fill: s.filling, seal: s.seals[k] ?? 0, cooked: 1, burst: s.burst[k] ?? false, over: clamp(((s.delays[k] ?? 0) - 5) / 5) });
      });
      for (const o of onionBits) {
        g.fillStyle = '#b8742a';
        g.beginPath();
        g.ellipse(200 + o.x, 318 + o.y, 4 + o.r, 2.5, o.r, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = `rgba(255,236,170,${0.35 + 0.1 * Math.sin(t * 2)})`;
      g.beginPath();
      g.ellipse(180, 300, 40, 10, -0.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
      steam.draw(g);
      g.fillStyle = 'rgba(20,10,5,0.65)';
      roundRect(g, 14, 336, 372, 196, 14);
      g.fill();
      parts.forEach(([name, val, sc], n) => {
        const y = 370 + n * 36;
        g.textAlign = 'left';
        g.fillStyle = C.cream;
        g.font = '700 19px Georgia, serif';
        g.fillText(name, 30, y);
        g.fillStyle = sc > 0.8 ? '#7be08b' : sc > 0.5 ? C.gold : '#ff8a7a';
        g.textAlign = 'right';
        g.font = '600 17px system-ui';
        g.fillText(val, 370, y);
      });
    },
    isDone: () => true,
    actions: () => [
      { label: 'Cook again', run: () => host.openDish('pierogi') },
      { label: 'Next: Barszcz →', primary: true, run: () => host.openDish('barszcz') },
    ],
  };
}

export const pierogi: Dish = {
  id: 'pierogi',
  name: 'Pierogi',
  english: 'dumplings',
  steps() {
    const s: State = {
      thickness: 2,
      rollScore: 1,
      filling: 'ruskie',
      fills: Array.from({ length: COUNT }, () => 0),
      seals: Array.from({ length: COUNT }, () => 0),
      burst: Array.from({ length: COUNT }, () => false),
      delays: Array.from({ length: COUNT }, () => 2),
    };
    return [knead(), roll(s), cut(s), fill(s), pinch(s), boil(s), verdict(s)];
  },
};
