import { Bits, Bubbles, C, Steam, drawBoard, drawBowl, drawPot, potSurface, roundRect } from './art';
import { sfx } from './audio';
import { type Dish, type Mood, type Pt, type Step, host } from './host';
import { type RGB, clamp, css, dist, easeInOut, inEllipse, lerp, mix, ramp, rand, seeded } from './util';
import { verdictStep } from './verdict';

type G = CanvasRenderingContext2D;

interface State {
  extract: number;
  dull: number;
  acid: number;
  spices: Set<string>;
  maxHeat: number;
}

// ---------- colour of the soup ----------
const WATER: RGB = [200, 214, 214];
const PINK: RGB = [214, 120, 150];
const PURPLE: RGB = [118, 22, 62];
export const RUBY: RGB = [170, 10, 40];
const ORANGE: RGB = [214, 70, 44];
const BROWN: RGB = [112, 58, 48];
const FLESH: RGB = [176, 22, 82];

function soup(e: number, a: number, dull: number): RGB {
  let c = ramp([WATER, PINK, PURPLE], e);
  c = mix(c, RUBY, Math.min(1, a) * e);
  if (a > 1.1) c = mix(c, ORANGE, (a - 1.1) / 0.6);
  return mix(c, BROWN, dull * 0.7);
}

/** Position on the colour meter: 1 is perfect ruby, below is pale, above is orange. */
const meterPos = (s: State): number =>
  0.6 * s.extract + 0.4 * Math.min(s.acid, 1) * s.extract + Math.max(0, s.acid - 1.1) * 0.5 - 0.35 * s.dull;

const METER_MAX = 1.3;
const TARGET: [number, number] = [0.92, 1.06];

function meterColour(p: number): RGB {
  const e = Math.min(1, p / 0.6);
  const a = p <= 0.6 ? 0 : p <= 1 ? (p - 0.6) / 0.4 : 1.1 + (p - 1) * 2;
  return soup(e, a, 0);
}

function drawMeter(g: G, s: State, t: number, y = 160): void {
  const x0 = 40;
  const w = 320;
  g.fillStyle = 'rgba(20,10,5,0.7)';
  roundRect(g, x0 - 12, y - 30, w + 24, 62, 14);
  g.fill();
  const grad = g.createLinearGradient(x0, 0, x0 + w, 0);
  for (let i = 0; i <= 12; i++) grad.addColorStop(i / 12, css(meterColour((i / 12) * METER_MAX)));
  g.fillStyle = grad;
  roundRect(g, x0, y, w, 18, 9);
  g.fill();
  const tx0 = x0 + (TARGET[0] / METER_MAX) * w;
  const tx1 = x0 + (TARGET[1] / METER_MAX) * w;
  g.strokeStyle = '#ffe9a8';
  g.lineWidth = 2;
  g.setLineDash([4, 3]);
  g.strokeRect(tx0, y - 4, tx1 - tx0, 26);
  g.setLineDash([]);
  const p = clamp(meterPos(s), 0, METER_MAX);
  const mx = x0 + (p / METER_MAX) * w;
  g.fillStyle = css(soup(s.extract, s.acid, s.dull));
  g.strokeStyle = C.cream;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(mx, y + 9, 13, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = C.cream;
  g.font = '700 17px Georgia, serif';
  g.textAlign = 'left';
  g.fillText('Colour', x0, y - 9);
  g.textAlign = 'right';
  g.font = '700 16px system-ui';
  const inZone = p >= TARGET[0] && p <= TARGET[1];
  g.fillStyle = inZone ? `rgba(255,233,168,${0.75 + 0.25 * Math.sin(t * 6)})` : C.cream;
  g.fillText(inZone ? 'ruby ✦' : p < TARGET[0] ? (p < 0.5 ? 'pale' : 'not yet ruby') : 'too orange', x0 + w, y - 10);
}

// ---------- the beet ----------
function beetPath(g: G | Path2D, cx: number, cy: number, R: number): void {
  g.moveTo(cx, cy - R * 0.95);
  g.bezierCurveTo(cx + R * 0.75, cy - R * 1.0, cx + R * 1.1, cy - R * 0.2, cx + R * 0.85, cy + R * 0.35);
  g.bezierCurveTo(cx + R * 0.6, cy + R * 0.8, cx + R * 0.2, cy + R * 0.95, cx, cy + R * 1.25);
  g.bezierCurveTo(cx - R * 0.2, cy + R * 0.95, cx - R * 0.6, cy + R * 0.8, cx - R * 0.85, cy + R * 0.35);
  g.bezierCurveTo(cx - R * 1.1, cy - R * 0.2, cx - R * 0.75, cy - R * 1.0, cx, cy - R * 0.95);
}

function beetFlesh(g: G, cx: number, cy: number, R: number): void {
  g.save();
  g.beginPath();
  beetPath(g, cx, cy, R);
  const grad = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R * 1.2);
  grad.addColorStop(0, '#d23a78');
  grad.addColorStop(0.6, css(FLESH));
  grad.addColorStop(1, '#6e0b35');
  g.fillStyle = grad;
  g.fill();
  g.clip();
  g.strokeStyle = 'rgba(255,170,210,0.22)';
  g.lineWidth = 2;
  for (let k = 1; k <= 4; k++) {
    g.beginPath();
    g.ellipse(cx, cy + R * 0.1, R * 0.22 * k, R * 0.24 * k, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.beginPath();
  g.ellipse(cx - R * 0.35, cy - R * 0.45, R * 0.25, R * 0.1, -0.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function peel(): Step {
  const cx = 200;
  const cy = 260;
  const R = 105;
  const S = 2;
  const box = { x: cx - 130, y: cy - 130, w: 260, h: 290 };
  const skin = document.createElement('canvas');
  skin.width = box.w * S;
  skin.height = box.h * S;
  const sg = skin.getContext('2d');
  if (!sg) throw new Error('No canvas');
  sg.scale(S, S);
  sg.translate(-box.x, -box.y);
  sg.beginPath();
  beetPath(sg, cx, cy, R);
  const sgrad = sg.createRadialGradient(cx - 30, cy - 40, 10, cx, cy, R * 1.2);
  sgrad.addColorStop(0, '#7a3346');
  sgrad.addColorStop(1, '#3f1622');
  sg.fillStyle = sgrad;
  sg.fill();
  sg.save();
  sg.clip();
  const rnd = seeded(9);
  for (let i = 0; i < 90; i++) {
    sg.fillStyle = rnd() < 0.5 ? 'rgba(30,10,10,0.35)' : 'rgba(140,90,80,0.25)';
    sg.beginPath();
    sg.ellipse(box.x + rnd() * box.w, box.y + rnd() * box.h, 1 + rnd() * 4, 0.8 + rnd() * 1.5, rnd() * 3, 0, Math.PI * 2);
    sg.fill();
  }
  sg.strokeStyle = 'rgba(30,10,10,0.3)';
  for (let i = 0; i < 9; i++) {
    const y = cy - R + rnd() * R * 2;
    sg.beginPath();
    sg.moveTo(cx - R, y);
    sg.quadraticCurveTo(cx, y + 10 * (rnd() - 0.5), cx + R, y + 6);
    sg.stroke();
  }
  sg.restore();
  sg.globalCompositeOperation = 'destination-out';
  sg.lineCap = 'round';
  sg.lineWidth = 38;

  const cells: { x: number; y: number; peeled: boolean }[] = [];
  for (let gx = 0; gx < 24; gx++) {
    for (let gy = 0; gy < 26; gy++) {
      const x = box.x + (gx + 0.5) * (box.w / 24);
      const y = box.y + (gy + 0.5) * (box.h / 26);
      if (inEllipse(x, y, cx, cy + R * 0.1, R * 0.86, R * 0.98)) cells.push({ x, y, peeled: false });
    }
  }
  let last: Pt | null = null;
  let travelled = 0;
  let fade = 1;
  const bits = new Bits();
  const coverage = (): number => cells.filter((c) => c.peeled).length / cells.length;
  const segDist = (p: Pt, a: Pt, b: Pt): number => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = dx * dx + dy * dy || 1;
    const k = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l);
    return dist(p.x, p.y, a.x + dx * k, a.y + dy * k);
  };
  return {
    title: 'Peel the beets',
    hint: 'Swipe over the beet to peel off the skin',
    tip: 'Red beets, from the cellar. Peel them — and yes, your fingers will be pink until Easter.',
    down(p) {
      last = p;
    },
    move(p) {
      if (!last || fade < 1) return;
      sg.beginPath();
      sg.moveTo(last.x, last.y);
      sg.lineTo(p.x, p.y);
      sg.stroke();
      let fresh = 0;
      for (const c of cells) {
        if (!c.peeled && segDist(c, last, p) < 20) {
          c.peeled = true;
          fresh++;
        }
      }
      travelled += dist(p.x, p.y, last.x, last.y);
      if (fresh && travelled > 30) {
        travelled = 0;
        sfx('grate');
        bits.add({ x: p.x, y: p.y, kind: 'strip', size: rand(7, 11), color: '#4a1b28', vx: rand(-60, 60), vy: rand(-80, -20), grav: 600, vr: rand(-8, 8), max: 1.1 });
      }
      last = p;
    },
    up() {
      last = null;
    },
    update(dt) {
      bits.update(dt);
      if (coverage() >= 0.9 && fade === 1) fade = 0.999;
      if (fade < 1) fade = Math.max(0, fade - dt * 2);
    },
    draw(g) {
      drawBoard(g, 30, 90, 340, 400, 0);
      beetFlesh(g, cx, cy, R);
      g.globalAlpha = fade;
      g.drawImage(skin, box.x, box.y, box.w, box.h);
      g.globalAlpha = 1;
      // stalks and the root tail stay
      g.strokeStyle = '#5a2a2a';
      g.lineWidth = 3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx, cy + R * 1.22);
      g.bezierCurveTo(cx + 4, cy + R * 1.4, cx - 10, cy + R * 1.45, cx + 2, cy + R * 1.65);
      g.stroke();
      for (const [dx, col] of [[-12, '#7c2a4a'], [0, '#4f7a3a'], [12, '#7c2a4a']] as const) {
        g.strokeStyle = col;
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(cx + dx * 0.6, cy - R * 0.9);
        g.lineTo(cx + dx, cy - R * 1.08);
        g.stroke();
      }
      bits.draw(g);
    },
    progress: () => clamp(coverage() / 0.9),
    isDone: () => fade === 0,
    doneTip: () => ['Look at that colour inside! Now we grate.', 'smile'],
  };
}

function grate(): Step {
  let r = 58;
  let beetY = 220;
  let last: Pt | null = null;
  let work = 0;
  const pile: { x: number; y: number; a: number; l: number }[] = [];
  const splats: { x: number; y: number; r: number }[] = [];
  const bits = new Bits();
  const done = (): boolean => r <= 18;
  return {
    title: 'Grate them',
    hint: 'Drag the beet up and down along the grater',
    tip: 'Grate on the big holes. Mind your knuckles, kochanie!',
    down(p) {
      last = p;
    },
    move(p) {
      if (!last || done()) return;
      const dy = Math.abs(p.y - last.y);
      beetY = clamp(p.y, 170, 380);
      if (dy > 0.5) {
        r = Math.max(18, r - dy * 0.011);
        work += dy;
        sfx('grate');
        if (work > 14) {
          work = 0;
          bits.add({ x: rand(155, 245), y: 425, kind: 'strip', size: rand(5, 8), color: css(FLESH), vy: rand(40, 90), vx: rand(-20, 20), grav: 500, vr: rand(-5, 5), max: 0.25 });
          if (pile.length < 220) {
            const spread = 30 + pile.length * 0.35;
            pile.push({ x: 200 + rand(-1, 1) * spread, y: 468 - Math.random() * (10 + pile.length * 0.08), a: rand(0, Math.PI), l: rand(6, 11) });
          }
          if (Math.random() < 0.15) splats.push({ x: rand(50, 350), y: rand(440, 500), r: rand(1.5, 4) });
        }
      }
      last = p;
    },
    up() {
      last = null;
    },
    update(dt) {
      bits.update(dt);
    },
    draw(g) {
      drawBoard(g, 20, 400, 360, 120, 0);
      for (const s of splats) {
        g.fillStyle = 'rgba(150,20,70,0.6)';
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }
      g.lineCap = 'round';
      for (const s of pile) {
        g.strokeStyle = css(mix(FLESH, [90, 0, 40], (s.l - 6) / 8));
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(s.x - Math.cos(s.a) * s.l * 0.5, s.y - Math.sin(s.a) * s.l * 0.3);
        g.quadraticCurveTo(s.x, s.y - 4, s.x + Math.cos(s.a) * s.l * 0.5, s.y + Math.sin(s.a) * s.l * 0.3);
        g.stroke();
      }
      // box grater
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.4)';
      g.shadowBlur = 14;
      g.shadowOffsetY = 6;
      g.beginPath();
      g.moveTo(142, 140);
      g.lineTo(258, 140);
      g.lineTo(278, 432);
      g.lineTo(122, 432);
      g.closePath();
      const metal = g.createLinearGradient(122, 0, 278, 0);
      metal.addColorStop(0, '#8a9098');
      metal.addColorStop(0.4, '#e4e8ec');
      metal.addColorStop(0.6, '#c6ccd2');
      metal.addColorStop(1, '#7d838b');
      g.fillStyle = metal;
      g.fill();
      g.restore();
      g.strokeStyle = '#555b62';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(170, 140);
      g.quadraticCurveTo(200, 96, 230, 140);
      g.stroke();
      for (let row = 0; row < 11; row++) {
        const y = 160 + row * 25;
        const half = lerp(52, 68, (y - 140) / 292);
        for (let i = -2; i <= 2; i++) {
          const x = 200 + i * half * 0.38 + (row % 2) * 10;
          g.fillStyle = '#3c4148';
          g.beginPath();
          g.ellipse(x, y, 8, 3.5, 0, 0, Math.PI);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.7)';
          g.beginPath();
          g.ellipse(x, y - 1, 8, 2.5, 0, Math.PI, Math.PI * 2);
          g.fill();
        }
      }
      if (!done() || r > 18.5) {
        g.save();
        g.translate(0, beetY - 260 * (r / 58));
        beetFlesh(g, 200, 260 * (r / 58), r);
        g.restore();
      }
      bits.draw(g);
    },
    progress: () => clamp((58 - r) / 40),
    isDone: done,
    doneTip: () => ['A whole mountain of ruby. To the pot!', 'smile'],
  };
}

const SPICES = [
  { id: 'bay', name: 'Bay leaf', x: 80 },
  { id: 'allspice', name: 'Allspice', x: 200 },
  { id: 'garlic', name: 'Garlic', x: 320 },
] as const;

function drawSpice(g: G, id: string, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  if (id === 'bay') {
    g.fillStyle = '#5f7f3a';
    g.beginPath();
    g.moveTo(-20, 6);
    g.quadraticCurveTo(0, -18, 22, -6);
    g.quadraticCurveTo(2, 18, -20, 6);
    g.fill();
    g.strokeStyle = '#3f5a24';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-20, 6);
    g.lineTo(22, -6);
    g.stroke();
  } else if (id === 'allspice') {
    for (const [dx, dy] of [[-8, 2], [6, 4], [0, -7], [10, -5]]) {
      g.fillStyle = '#5a3420';
      g.beginPath();
      g.arc(dx!, dy!, 6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,220,180,0.3)';
      g.beginPath();
      g.arc(dx! - 2, dy! - 2, 2, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    g.fillStyle = '#f4efe2';
    g.beginPath();
    g.moveTo(0, -16);
    g.quadraticCurveTo(16, -2, 10, 12);
    g.quadraticCurveTo(0, 16, -10, 12);
    g.quadraticCurveTo(-16, -2, 0, -16);
    g.fill();
    g.strokeStyle = '#cfc6b0';
    g.lineWidth = 1.5;
    g.stroke();
  }
  g.restore();
}

const POT = { cx: 200, cy: 300, rx: 150, depth: 118 };

const shredRnd = seeded(77);
const SHREDS = Array.from({ length: 70 }, () => ({ a: shredRnd() * Math.PI * 2, d: Math.sqrt(shredRnd()), r: shredRnd() * 3, l: 6 + shredRnd() * 6 }));

function potContents(s: State, beetsIn: number, floaters: { id: string; x: number; y: number }[], t: number) {
  const shreds = SHREDS;
  return (g: G, lx: number, ly: number, lrx: number, lry: number): void => {
    const n = Math.floor(shreds.length * beetsIn);
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const q = shreds[i]!;
      const x = lx + Math.cos(q.a + t * 0.05) * lrx * q.d * 0.9;
      const y = ly + Math.sin(q.a + t * 0.05) * lry * q.d * 0.9;
      g.strokeStyle = css(mix(FLESH, soup(s.extract, s.acid, s.dull), 0.35 + s.extract * 0.4), 0.9);
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x - q.l / 2, y);
      g.quadraticCurveTo(x, y - q.r - 2, x + q.l / 2, y + q.r * 0.3);
      g.stroke();
    }
    for (const f of floaters) drawSpice(g, f.id, lx + f.x + Math.sin(t + f.x) * 3, ly + f.y, 0.6);
  };
}

function simmer(s: State): Step {
  let beetsIn = 0;
  let adding = false;
  let heat = 0;
  let lastSay = 0;
  const floaters: { id: string; x: number; y: number }[] = [];
  const flying: { id: string; t: number; x: number }[] = [];
  const steam = new Steam();
  const bubbles = new Bubbles();
  const HEAT = ['off', 'low', 'medium', 'high'];
  const say = (text: string, mood: Mood): void => {
    if (performance.now() - lastSay > 2500) {
      lastSay = performance.now();
      host.say(text, mood);
    }
  };
  const addSpice = (id: string, x: number): void => {
    if (s.spices.has(id)) return;
    s.spices.add(id);
    flying.push({ id, t: 0, x });
    sfx('whoosh');
    host.refresh();
  };
  const setHeat = (h: number): void => {
    heat = clamp(h, 0, 3);
    s.maxHeat = Math.max(s.maxHeat, heat);
    if (heat === 3) say('Not a rolling boil! Barszcz that boils hard loses its colour.', 'hmm');
    else if (heat === 0 && s.extract < 1) say('It needs a little heat, kochanie.', 'hmm');
    host.refresh();
  };
  return {
    title: 'Simmer with spices',
    hint: 'Tap the pot to add beets, tap spices in, set the heat',
    tip: 'Water, beets, a bay leaf, a few allspice berries, a clove of garlic. Gently, gently — just a shiver on top.',
    down(p) {
      if (!beetsIn && !adding && inEllipse(p.x, p.y, POT.cx, POT.cy + 40, POT.rx, 110)) {
        adding = true;
        sfx('plop');
        return;
      }
      for (const sp of SPICES) if (dist(p.x, p.y, sp.x, 80) < 44) addSpice(sp.id, sp.x);
    },
    update(dt) {
      if (adding) {
        beetsIn = Math.min(1, beetsIn + dt * 1.5);
        if (beetsIn >= 1) {
          adding = false;
          host.refresh();
        }
      }
      if (beetsIn >= 1 && s.extract < 1) {
        s.extract = Math.min(1, s.extract + [0, 0.045, 0.085, 0.13][heat]! * dt);
        if (heat === 3) s.dull = Math.min(1, s.dull + 0.07 * dt);
      }
      const surf = potSurface({ ...POT, liquid: WATER, heat: 0, t: 0 });
      bubbles.update(dt, surf.lx, surf.ly, surf.lrx, surf.lry, [0, 3, 9, 32][heat]!, () => {
        if (Math.random() < 0.2) sfx('bubble');
      });
      steam.update(dt, POT.cx, POT.cy - 6, POT.rx * 0.7, [0.5, 4, 8, 15][heat]!);
      for (const f of flying) {
        f.t += dt / 0.5;
        if (f.t >= 1) {
          floaters.push({ id: f.id, x: rand(-90, 90), y: rand(-20, 20) });
          sfx('plop');
        }
      }
      for (let i = flying.length - 1; i >= 0; i--) if ((flying[i]?.t ?? 0) >= 1) flying.splice(i, 1);
    },
    draw(g, t) {
      for (const sp of SPICES) {
        const used = s.spices.has(sp.id);
        g.fillStyle = used ? 'rgba(20,10,5,0.3)' : 'rgba(246,236,214,0.92)';
        roundRect(g, sp.x - 46, 38, 92, 84, 14);
        g.fill();
        if (!used) drawSpice(g, sp.id, sp.x, 72, 1.2);
        g.fillStyle = used ? 'rgba(246,236,214,0.6)' : C.ink;
        g.font = '700 13px system-ui';
        g.textAlign = 'center';
        g.fillText(used ? 'in the pot ✓' : sp.name, sp.x, 112);
      }
      drawMeter(g, s, t, 170);
      const liq = beetsIn ? soup(s.extract, s.acid, s.dull) : WATER;
      const c2 = potContents(s, beetsIn, floaters, t);
      drawPot(g, { ...POT, liquid: liq, heat: heat / 3, t, contents: (c, lx, ly, lrx, lry) => { c2(c, lx, ly, lrx, lry); bubbles.draw(c, liq); } });
      for (const f of flying) {
        const k = easeInOut(f.t);
        drawSpice(g, f.id, lerp(f.x, POT.cx, k), lerp(72, POT.cy + 10, k) - Math.sin(k * Math.PI) * 40, 1 - k * 0.4);
      }
      if (adding) {
        for (let i = 0; i < 14; i++) {
          const k = (beetsIn * 3 + i / 14) % 1;
          g.strokeStyle = css(FLESH);
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(POT.cx - 60 + i * 9, 230 + k * 70);
          g.lineTo(POT.cx - 54 + i * 9, 236 + k * 70);
          g.stroke();
        }
      }
      steam.draw(g);
      g.fillStyle = 'rgba(20,10,5,0.7)';
      roundRect(g, 136, 492, 128, 34, 10);
      g.fill();
      g.fillStyle = heat === 3 ? '#ff8a7a' : C.cream;
      g.font = '700 15px system-ui';
      g.textAlign = 'center';
      g.fillText(`Heat: ${HEAT[heat]}`, 200, 515);
      if (!beetsIn && !adding) {
        g.fillStyle = `rgba(255,255,255,${0.6 + 0.3 * Math.sin(t * 4)})`;
        g.font = '700 16px Georgia, serif';
        g.fillText('Tap the pot to add the beets', 200, 245);
      }
    },
    progress: () => s.extract,
    isDone: () => s.extract >= 1,
    actions: () =>
      beetsIn < 1
        ? [{ label: 'Add the grated beets', primary: true, enabled: () => !adding, run: () => { adding = true; sfx('plop'); } }]
        : s.extract >= 1
          ? []
          : [
              { label: '− Heat', enabled: () => heat > 0, run: () => setHeat(heat - 1) },
              { label: '+ Heat', enabled: () => heat < 3, run: () => setHeat(heat + 1) },
              ...SPICES.filter((sp) => !s.spices.has(sp.id)).map((sp) => ({ label: `+ ${sp.name}`, run: () => addSpice(sp.id, sp.x) })),
            ],
    doneTip: (): [string, Mood] =>
      s.dull > 0.2 ? ['It boiled too hard… see, the colour went brownish.', 'sigh'] : ['Beautiful. Off the heat — now the zakwas, to make it sing.', 'smile'],
  };
}

function sour(s: State): Step {
  let pour = 0;
  let served = false;
  let wasInZone = false;
  const steam = new Steam();
  const bits = new Bits();
  const ripples: { x: number; y: number; t: number }[] = [];
  const floaters = [...s.spices].map((id) => ({ id, x: rand(-90, 90), y: rand(-18, 18) }));
  const surf = potSurface({ ...POT, liquid: WATER, heat: 0, t: 0 });
  const splash = (): void => {
    if (pour > 0 || served) return;
    pour = 1;
    sfx('whoosh');
  };
  return {
    title: 'Sour it to ruby',
    hint: 'Tap the zakwas bottle until the meter says ruby',
    tip: 'Now the zakwas — the sour beet juice I started a week ago. A splash at a time, and watch it turn to ruby.',
    down(p) {
      if (dist(p.x, p.y, 330, 170) < 60) splash();
    },
    update(dt) {
      steam.update(dt, POT.cx, POT.cy - 6, POT.rx * 0.6, 3);
      bits.update(dt);
      for (const r of ripples) r.t += dt;
      if (pour > 0) {
        pour -= dt * 1.6;
        if (Math.random() < dt * 30) bits.add({ x: 270 + rand(-3, 3), y: 142, vy: 160, grav: 600, size: rand(2, 3.5), color: 'rgba(225,200,170,0.95)', max: 0.32 });
        if (pour <= 0) {
          pour = 0;
          s.acid += 0.14;
          sfx('drip');
          ripples.push({ x: surf.lx + rand(-30, 30), y: surf.ly + rand(-8, 8), t: 0 });
          const p = meterPos(s);
          const inZone = p >= TARGET[0] && p <= TARGET[1];
          if (inZone && !wasInZone) {
            host.say('There! See how it glows like a ruby?', 'proud');
            sfx('ding');
            for (let i = 0; i < 10; i++) bits.add({ x: surf.lx + rand(-100, 100), y: surf.ly + rand(-25, 25), kind: 'spark', size: rand(5, 9), color: '#ffd6e0', max: 1 });
          } else if (p > TARGET[1] && wasInZone) host.say('Careful! Now it turns sour and orange.', 'hmm');
          else if (s.acid > 1.45) host.say('Oj, sour like a lemon now…', 'sigh');
          wasInZone = inZone;
          host.refresh();
        }
      }
    },
    draw(g, t) {
      drawMeter(g, s, t, 60);
      const liq = soup(s.extract, s.acid, s.dull);
      const c2 = potContents(s, 1, floaters, t);
      const p = meterPos(s);
      const inZone = p >= TARGET[0] && p <= TARGET[1];
      drawPot(g, {
        ...POT,
        liquid: liq,
        heat: 0,
        t,
        contents: (c, lx, ly, lrx, lry) => {
          c2(c, lx, ly, lrx, lry);
          for (const r of ripples) {
            if (r.t > 1.2) continue;
            c.strokeStyle = `rgba(255,220,230,${0.6 * (1 - r.t / 1.2)})`;
            c.lineWidth = 2;
            c.beginPath();
            c.ellipse(r.x, r.y, 8 + r.t * 60, (8 + r.t * 60) * 0.35, 0, 0, Math.PI * 2);
            c.stroke();
          }
          if (inZone) {
            // the ruby glint
            const gx = lx - lrx * 0.35 + Math.sin(t * 0.8) * 30;
            const grad = c.createRadialGradient(gx, ly - lry * 0.3, 1, gx, ly - lry * 0.3, 60);
            grad.addColorStop(0, `rgba(255,120,150,${0.55 + 0.15 * Math.sin(t * 3)})`);
            grad.addColorStop(1, 'rgba(255,120,150,0)');
            c.fillStyle = grad;
            c.fillRect(lx - lrx, ly - lry, lrx * 2, lry * 2);
          }
        },
      });
      // zakwas bottle
      g.save();
      g.translate(330, 170);
      g.rotate(pour > 0 ? -1.1 * Math.sin(Math.min(1, (1 - pour) * 3) * Math.PI * 0.5) : 0);
      g.fillStyle = 'rgba(230,235,225,0.45)';
      roundRect(g, -22, -40, 44, 80, 12);
      g.fill();
      g.fillStyle = 'rgba(205,150,140,0.9)';
      roundRect(g, -19, -10, 38, 47, 9);
      g.fill();
      g.fillStyle = 'rgba(230,235,225,0.5)';
      roundRect(g, -9, -62, 18, 26, 5);
      g.fill();
      g.fillStyle = '#a5794a';
      roundRect(g, -10, -70, 20, 12, 4);
      g.fill();
      g.fillStyle = C.cream;
      roundRect(g, -20, 2, 40, 18, 3);
      g.fill();
      g.fillStyle = C.red;
      g.font = '700 10px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('zakwas', 0, 15);
      g.restore();
      bits.draw(g);
      steam.draw(g);
    },
    progress: () => clamp(meterPos(s) / 1),
    isDone: () => served,
    actions: () =>
      served
        ? []
        : [
            { label: 'Splash of zakwas', enabled: () => pour === 0, run: splash },
            { label: 'Taste & serve ✓', primary: true, enabled: () => s.acid > 0 && pour === 0, run: () => { served = true; host.refresh(); } },
          ],
    doneTip: (): [string, Mood] => {
      const p = meterPos(s);
      if (p < TARGET[0]) return ['Hmm… too pale. Barszcz must glow!', 'sigh'];
      if (p > TARGET[1]) return ['A bit too sour, but it wakes you up. Now the uszka.', 'hmm'];
      return ['Ruby red, like it should be. Now the little ears.', 'proud'];
    },
  };
}

export function uszko(g: G, x: number, y: number, s: number, state: number, k: number, t: number): void {
  // state 0 square, 1 triangle, 2 ear. k animates into the state.
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const dough = '#f3e6c9';
  const edge = 'rgba(150,105,55,0.5)';
  if (state === 0 || (state === 1 && k < 1)) {
    // a diamond of dough; the top corner folds down over the filling
    const f = state === 1 ? easeInOut(k) : 0;
    g.fillStyle = dough;
    g.strokeStyle = edge;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-42, 0);
    g.lineTo(0, 42);
    g.lineTo(42, 0);
    g.lineTo(0, -42 * (1 - f));
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#5a3a22';
    g.beginPath();
    g.arc(0, 10, 12, 0, Math.PI * 2);
    g.fill();
    if (f > 0) {
      g.fillStyle = '#f8eedb';
      g.beginPath();
      g.moveTo(-42, 0);
      g.lineTo(0, lerp(-42, 42, f));
      g.lineTo(42, 0);
      g.closePath();
      g.fill();
      g.stroke();
    }
  } else if (state === 1 || (state === 2 && k < 1)) {
    const f = state === 2 ? easeInOut(k) : 0;
    // triangle; its two side corners curl round to meet below
    const lx = lerp(-42, -10, f);
    const rx = lerp(42, 10, f);
    const sy = lerp(0, 34, f);
    g.fillStyle = '#f8eedb';
    g.strokeStyle = edge;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(lx, sy);
    g.quadraticCurveTo(lerp(-30, -34, f), lerp(20, 4, f), 0, 42 - f * 70);
    g.quadraticCurveTo(lerp(30, 34, f), lerp(20, 4, f), rx, sy);
    g.quadraticCurveTo(0, lerp(0, 10, f), lx, sy);
    g.fill();
    g.stroke();
    for (let i = 1; i < 6; i++) {
      const u = i / 6;
      g.beginPath();
      g.moveTo(lerp(lx, rx, u), lerp(sy, sy, u) - 2);
      g.lineTo(lerp(lx, rx, u) + 2, sy + 5);
      g.stroke();
    }
  } else {
    // finished uszko: a plump little ear with its tip up and the corners joined below
    const bob = Math.sin(t * 3 + x) * 1.2;
    g.translate(0, bob);
    g.fillStyle = '#f8eedb';
    g.strokeStyle = edge;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-15, -6);
    g.quadraticCurveTo(-4, -24, 0, -36);
    g.quadraticCurveTo(4, -24, 15, -6);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-32, 4);
    g.quadraticCurveTo(0, -20, 32, 4);
    g.bezierCurveTo(34, 26, 10, 30, 0, 22);
    g.bezierCurveTo(-10, 30, -34, 26, -32, 4);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.ellipse(-10, 2, 10, 5, -0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f3e6c9';
    for (const dx of [-6, 6]) {
      g.beginPath();
      g.arc(dx, 25, 7, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.strokeStyle = 'rgba(150,105,55,0.35)';
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(i * 8, Math.abs(i) * 3.5 - 6);
      g.lineTo(i * 8 + 2, Math.abs(i) * 2);
      g.stroke();
    }
  }
  g.restore();
}

function uszka(): Step {
  const XS = [80, 200, 320];
  const state = [0, 0, 0];
  const anim = [1, 1, 1];
  const bits = new Bits();
  const fold = (i: number): void => {
    if ((state[i] ?? 2) >= 2 || (anim[i] ?? 0) < 1) return;
    state[i] = (state[i] ?? 0) + 1;
    anim[i] = 0;
    sfx(state[i] === 2 ? 'crimp' : 'whoosh');
    if (state[i] === 2) for (let k = 0; k < 6; k++) bits.add({ x: XS[i]! + rand(-30, 30), y: 300 + rand(-30, 30), kind: 'spark', size: 6, color: '#ffe9a8', max: 0.7 });
    host.refresh();
  };
  return {
    title: 'Fold the uszka',
    hint: 'Tap each square twice: fold it, then join the corners',
    tip: 'Uszka — little ears. Mushroom filling, a tiny square, fold to a triangle, then pinch the corners together.',
    down(p) {
      XS.forEach((x, i) => {
        if (dist(p.x, p.y, x, 300) < 58) fold(i);
      });
    },
    update(dt) {
      bits.update(dt);
      for (let i = 0; i < 3; i++) anim[i] = Math.min(1, (anim[i] ?? 1) + dt * 2.2);
    },
    draw(g, t) {
      drawBoard(g, 20, 150, 360, 300, 0.6);
      XS.forEach((x, i) => uszko(g, x, 300, 1.05, state[i] ?? 0, anim[i] ?? 1, t));
      bits.draw(g);
      g.fillStyle = C.cream;
      g.font = '700 16px Georgia, serif';
      g.textAlign = 'center';
      g.fillText(`${state.filter((v) => v === 2).length} / 3 uszka`, 200, 130);
    },
    progress: () => state.reduce((a, v) => a + v, 0) / 6,
    isDone: () => state.every((v) => v === 2) && anim.every((a) => a >= 1),
    actions: () =>
      state.every((v) => v === 2)
        ? []
        : [{ label: 'Fold next one', enabled: () => anim.every((a) => a >= 1), run: () => fold(state.findIndex((v) => v < 2)) }],
    doneTip: () => ['Little ears, ready to swim. Barszcz is served!', 'smile'],
  };
}

export const barszcz: Dish = {
  id: 'barszcz',
  name: 'Barszcz',
  english: 'beet soup',
  steps() {
    const s: State = { extract: 0, dull: 0, acid: 0, spices: new Set(), maxHeat: 0 };
    const verdict = verdictStep({
      id: 'barszcz',
      steam: { x: 200, y: 215, w: 80 },
      next: { label: 'Next: Bigos →', primary: true, run: () => host.openDish('bigos') },
      evaluate: () => {
        const p = meterPos(s);
        const colour = 1 - Math.min(1, Math.max(0, Math.abs(p - 0.99) - 0.07) / 0.3);
        const sourness = 1 - Math.min(1, Math.max(0, Math.abs(s.acid - 0.95) - 0.12) / 0.5);
        const gentle = 1 - s.dull;
        const spices = s.spices.size / 3;
        return {
          total: 0.1 + 0.1 * gentle + 0.1 * spices + 0.35 * colour + 0.2 * sourness + 0.15,
          parts: [
            ['Simmer', s.dull > 0.15 ? 'boiled too hard' : 'gentle', gentle],
            ['Spices', `${s.spices.size}/3`, spices],
            ['Colour', p < TARGET[0] ? 'too pale' : p > TARGET[1] ? 'orange-ish' : 'ruby!', colour],
            ['Sourness', s.acid < 0.75 ? 'flat' : s.acid > 1.15 ? 'too sour' : 'just right', sourness],
            ['Uszka', '3 little ears', 1],
          ],
          line: (spoons) => (p < 0.85 && spoons < 5 ? ['Too pale… where is the ruby? Barszcz must glow!', 'sigh'] : null),
        };
      },
      drawDish: (g, t) => {
        const col = soup(s.extract, s.acid, s.dull);
        drawBowl(g, 200, 220, 150, col, (c, rx, ry) => {
          const grad = c.createRadialGradient(-rx * 0.3, -ry * 0.3, 1, 0, 0, rx);
          grad.addColorStop(0, 'rgba(255,140,170,0.35)');
          grad.addColorStop(1, 'rgba(255,140,170,0)');
          c.fillStyle = grad;
          c.fillRect(-rx, -ry, rx * 2, ry * 2);
          for (const [x, y] of [[-55, -8], [10, 14], [60, -12]] as const) uszko(c, x + Math.sin(t + x) * 3, y, 0.42, 2, 1, t);
          c.strokeStyle = '#4f8a3a';
          c.lineWidth = 2;
          for (let i = 0; i < 7; i++) {
            const x = -20 + i * 7;
            c.beginPath();
            c.moveTo(x, -22);
            c.lineTo(x + 4, -28 + (i % 2) * 3);
            c.stroke();
          }
        });
      },
    });
    return [peel(), grate(), simmer(s), sour(s), uszka(), verdict];
  },
};
