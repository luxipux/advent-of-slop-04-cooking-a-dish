import { Bits, Bubbles, C, Steam, drawBoard, drawBowl, drawPot, potSurface, roundRect } from './art';
import { sfx } from './audio';
import { type Dish, type Mood, type Pt, type Step, host } from './host';
import { type RGB, clamp, css, dist, easeInOut, easeOut, inEllipse, lerp, mix, rand, seeded } from './util';
import { verdictStep } from './verdict';

type G = CanvasRenderingContext2D;
export type Item = 'kraut' | 'kielbasa' | 'mushrooms' | 'prunes';

export interface State {
  added: Set<Item>;
  good: number;
  scorched: number;
  overStir: number;
  age: number;
}

const DAYS = 4;
const CABBAGE: RGB = [196, 205, 140];
const DEEP: RGB = [92, 52, 30];
const ITEMS: { id: Item; name: string; x: number; tint: RGB }[] = [
  { id: 'kraut', name: 'Sauerkraut', x: 58, tint: [205, 190, 120] },
  { id: 'kielbasa', name: 'Kiełbasa', x: 152, tint: [170, 105, 70] },
  { id: 'mushrooms', name: 'Mushrooms', x: 248, tint: [120, 88, 58] },
  { id: 'prunes', name: 'Prunes', x: 342, tint: [96, 52, 48] },
];

export function stewColour(s: State): RGB {
  let c = CABBAGE;
  for (const it of ITEMS) if (s.added.has(it.id)) c = mix(c, it.tint, 0.32);
  return mix(c, DEEP, s.age * 0.85);
}

function drawItem(g: G, id: Item, x: number, y: number, sc = 1, rot = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(sc, sc);
  if (id === 'kraut') {
    g.fillStyle = 'rgba(225,235,235,0.55)';
    roundRect(g, -20, -22, 40, 44, 8);
    g.fill();
    g.strokeStyle = '#e8dc9a';
    g.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(-14, -10 + i * 4.5);
      g.quadraticCurveTo(0, -14 + i * 5, 14, -8 + i * 4);
      g.stroke();
    }
    g.fillStyle = '#c9a24a';
    roundRect(g, -16, -28, 32, 8, 3);
    g.fill();
  } else if (id === 'kielbasa') {
    g.strokeStyle = '#8f3f2e';
    g.lineWidth = 11;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 2, 16, Math.PI * 0.75, Math.PI * 2.25);
    g.stroke();
    g.strokeStyle = 'rgba(255,200,170,0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 2, 19, Math.PI * 1.1, Math.PI * 1.6);
    g.stroke();
    g.fillStyle = '#e6d2a0';
    g.fillRect(-2, 14, 4, 8);
  } else if (id === 'mushrooms') {
    for (const [dx, dy, r] of [[-9, 4, 1], [9, -2, 0.85], [0, 10, 0.75]] as const) {
      g.save();
      g.translate(dx, dy);
      g.scale(r, r);
      g.fillStyle = '#d9c6a0';
      g.fillRect(-3, -2, 6, 12);
      g.fillStyle = '#6b4226';
      g.beginPath();
      g.ellipse(0, -2, 12, 8, 0, Math.PI, Math.PI * 2);
      g.fill();
      g.restore();
    }
  } else {
    for (const [dx, dy] of [[-8, 3], [8, 5], [0, -6]] as const) {
      g.fillStyle = '#3a1c28';
      g.beginPath();
      g.ellipse(dx, dy, 9, 7, dx * 0.05, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,220,230,0.25)';
      g.beginPath();
      g.ellipse(dx - 3, dy - 2, 3, 2, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

/** The things floating in the stew, darkening as the days go by. */
export function stewPieces(s: State, extraSpots: number) {
  const rnd = seeded(23);
  const spots = Array.from({ length: 70 }, () => ({ a: rnd() * Math.PI * 2, d: Math.sqrt(rnd()) * 0.88, r: rnd() * 6, k: rnd() }));
  return (g: G, lx: number, ly: number, lrx: number, lry: number, spin: number): void => {
    const dark = s.age;
    spots.forEach((p, i) => {
      const x = lx + Math.cos(p.a + spin) * lrx * p.d;
      const y = ly + Math.sin(p.a + spin) * lry * p.d;
      const kind = i % 5;
      if (kind === 0 || kind === 1) {
        g.strokeStyle = css(mix(kind ? [215, 225, 160] : [230, 215, 140], DEEP, dark * 0.6), 0.9);
        g.lineWidth = 2.2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x - 6, y);
        g.quadraticCurveTo(x, y - 3 - p.r * 0.3, x + 6, y + 1);
        g.stroke();
      } else if (kind === 2 && s.added.has('kielbasa')) {
        g.fillStyle = css(mix([160, 70, 55], DEEP, dark * 0.4));
        g.beginPath();
        g.ellipse(x, y, 7, 4.5, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,230,210,0.6)';
        g.beginPath();
        g.arc(x - 2, y - 1, 1.2, 0, Math.PI * 2);
        g.arc(x + 2, y + 1, 1, 0, Math.PI * 2);
        g.fill();
      } else if (kind === 3 && s.added.has('mushrooms')) {
        g.fillStyle = css(mix([110, 70, 40], DEEP, dark * 0.3));
        g.beginPath();
        g.ellipse(x, y, 6, 3.5, p.a, Math.PI, Math.PI * 2);
        g.fill();
      } else if (kind === 4 && s.added.has('prunes')) {
        g.fillStyle = '#2e141e';
        g.beginPath();
        g.ellipse(x, y, 5, 3.5, p.a, 0, Math.PI * 2);
        g.fill();
      }
      if (i < extraSpots) {
        g.fillStyle = 'rgba(25,12,6,0.75)';
        g.beginPath();
        g.ellipse(x + 10, y + 4, 5 + p.r, 3 + p.r * 0.5, 0, 0, Math.PI * 2);
        g.fill();
      }
    });
    // glossy fat on top, more as it matures
    g.fillStyle = `rgba(255,220,150,${0.08 + dark * 0.16})`;
    for (let i = 0; i < 6; i++) {
      const p = spots[i * 7]!;
      g.beginPath();
      g.ellipse(lx + Math.cos(p.a) * lrx * 0.5, ly + Math.sin(p.a) * lry * 0.5, 9 + p.r, 4, 0, 0, Math.PI * 2);
      g.fill();
    }
  };
}

function chop(): Step {
  const N = 14;
  let chops = 0;
  let knife = 0;
  let cool = 0;
  const pile: { x: number; y: number; a: number; c: string }[] = [];
  const bits = new Bits();
  const cx = 150;
  const cy = 300;
  const R = 105;
  const edge = (): number => lerp(cx + R, cx - R + 8, chops / N);
  const doChop = (): void => {
    if (chops >= N || cool > 0) return;
    chops++;
    knife = 1;
    cool = 0.12;
    sfx('chop');
    const ex = edge();
    for (let i = 0; i < 12; i++) {
      pile.push({ x: rand(270, 370), y: rand(230, 420), a: rand(0, Math.PI), c: Math.random() < 0.6 ? '#dbe8b2' : '#9cc46a' });
    }
    for (let i = 0; i < 4; i++) bits.add({ x: ex, y: rand(220, 380), vx: rand(40, 120), vy: rand(-80, 0), grav: 500, kind: 'strip', size: 6, color: '#cfe3a6', max: 0.5, vr: rand(-6, 6) });
    host.refresh();
  };
  return {
    title: 'Chop the cabbage',
    hint: 'Tap the board to chop — fine, thin shreds',
    tip: 'Bigos is for patient people. First, fresh cabbage, chopped fine. Tap, tap, tap!',
    down(p) {
      if (p.y > 100 && p.y < 480) doChop();
    },
    update(dt) {
      knife = Math.max(0, knife - dt * 6);
      cool = Math.max(0, cool - dt);
      bits.update(dt);
    },
    draw(g) {
      drawBoard(g, 20, 120, 360, 360, 0);
      g.lineCap = 'round';
      for (const s of pile) {
        g.strokeStyle = s.c;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(s.x - Math.cos(s.a) * 9, s.y - Math.sin(s.a) * 3);
        g.quadraticCurveTo(s.x, s.y - 5, s.x + Math.cos(s.a) * 9, s.y + Math.sin(s.a) * 3);
        g.stroke();
      }
      const ex = edge();
      if (chops < N) {
        g.save();
        g.beginPath();
        g.rect(0, 0, ex, 540);
        g.clip();
        g.save();
        g.shadowColor = 'rgba(0,0,0,0.3)';
        g.shadowBlur = 12;
        g.shadowOffsetY = 6;
        g.fillStyle = '#8fbf5a';
        g.beginPath();
        g.arc(cx, cy, R, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.fillStyle = '#d5e7ad';
        g.beginPath();
        g.arc(cx, cy, R - 9, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.75)';
        g.lineWidth = 2.5;
        for (let k = 1; k <= 6; k++) {
          g.beginPath();
          for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.1) {
            const rr = (R - 12) * (k / 6.5) * (1 + 0.06 * Math.sin(a * 5 + k * 2));
            const x = cx + Math.cos(a) * rr;
            const y = cy + Math.sin(a) * rr;
            if (a === 0) g.moveTo(x, y);
            else g.lineTo(x, y);
          }
          g.stroke();
        }
        g.fillStyle = '#f3f6e6';
        g.beginPath();
        g.moveTo(cx - 14, cy + R - 10);
        g.lineTo(cx, cy + 10);
        g.lineTo(cx + 14, cy + R - 10);
        g.fill();
        g.restore();
        // cut face highlight
        g.strokeStyle = 'rgba(255,255,255,0.6)';
        g.lineWidth = 2;
        const h = Math.sqrt(Math.max(0, R * R - (ex - cx) ** 2));
        g.beginPath();
        g.moveTo(ex, cy - h);
        g.lineTo(ex, cy + h);
        g.stroke();
      }
      // knife
      const ky = lerp(-50, 0, knife > 0 ? 1 - Math.abs(knife - 0.5) * 2 : 0) + (knife > 0 ? 40 : -10);
      g.save();
      g.translate(ex + 4, ky);
      g.shadowColor = 'rgba(0,0,0,0.35)';
      g.shadowBlur = 10;
      g.shadowOffsetX = 4;
      const blade = g.createLinearGradient(-10, 0, 30, 0);
      blade.addColorStop(0, '#f2f4f6');
      blade.addColorStop(1, '#9aa1a8');
      g.fillStyle = blade;
      g.beginPath();
      g.moveTo(0, 170);
      g.lineTo(34, 170);
      g.lineTo(34, 380);
      g.quadraticCurveTo(10, 410, 0, 420);
      g.closePath();
      g.fill();
      g.fillStyle = '#3b2416';
      roundRect(g, 4, 90, 26, 84, 8);
      g.fill();
      g.fillStyle = '#c9c9c9';
      g.beginPath();
      g.arc(17, 115, 3, 0, Math.PI * 2);
      g.arc(17, 150, 3, 0, Math.PI * 2);
      g.fill();
      g.restore();
      bits.draw(g);
      g.fillStyle = C.cream;
      g.font = '700 17px Georgia, serif';
      g.textAlign = 'left';
      g.fillText(`${chops} / ${N} chops`, 26, 106);
    },
    progress: () => chops / N,
    isDone: () => chops >= N && knife === 0,
    actions: () => (chops >= N ? [] : [{ label: 'Chop', run: doChop }]),
    doneTip: () => ['Fine as hair. Into the big pot with it!', 'smile'],
  };
}

const POT = { cx: 200, cy: 318, rx: 150, depth: 108 };

function fillPot(s: State): Step {
  const flying: { id: Item; t: number }[] = [];
  const steam = new Steam();
  const bubbles = new Bubbles();
  const pieces = stewPieces(s, 0);
  const surf = potSurface({ ...POT, liquid: CABBAGE, heat: 0, t: 0 });
  const lines: Record<Item, string> = {
    kraut: 'Sauerkraut — from the barrel in the cellar. Squeeze it a little.',
    kielbasa: 'Kiełbasa, smoked. Smell it already?',
    mushrooms: 'Dried forest mushrooms, picked by grandpa in September.',
    prunes: 'And prunes! The secret. Sweet, smoky, dark.',
  };
  const add = (id: Item): void => {
    if (s.added.has(id) || flying.some((f) => f.id === id)) return;
    flying.push({ id, t: 0 });
    sfx('whoosh');
    host.say(lines[id], 'smile');
    host.refresh();
  };
  return {
    title: 'Into the pot',
    hint: 'Tap each ingredient to tip it into the pot',
    tip: 'Now everything goes in: sauerkraut, kiełbasa, mushrooms and prunes.',
    down(p) {
      for (const it of ITEMS) if (dist(p.x, p.y, it.x, 82) < 46) add(it.id);
    },
    update(dt) {
      for (const f of flying) {
        f.t += dt / 0.55;
        if (f.t >= 1 && !s.added.has(f.id)) {
          s.added.add(f.id);
          sfx('plop');
          host.refresh();
        }
      }
      for (let i = flying.length - 1; i >= 0; i--) if ((flying[i]?.t ?? 0) >= 1) flying.splice(i, 1);
      bubbles.update(dt, surf.lx, surf.ly, surf.lrx, surf.lry, 3);
      steam.update(dt, POT.cx, POT.cy - 6, POT.rx * 0.7, 4);
    },
    draw(g, t) {
      for (const it of ITEMS) {
        const used = s.added.has(it.id);
        g.fillStyle = used ? 'rgba(20,10,5,0.3)' : 'rgba(246,236,214,0.92)';
        roundRect(g, it.x - 44, 36, 88, 96, 14);
        g.fill();
        if (!used && !flying.some((f) => f.id === it.id)) drawItem(g, it.id, it.x, 74, 1.1);
        g.fillStyle = used ? 'rgba(246,236,214,0.7)' : C.ink;
        g.font = '700 13px system-ui';
        g.textAlign = 'center';
        g.fillText(used ? 'in ✓' : it.name, it.x, 122);
      }
      const col = stewColour(s);
      drawPot(g, {
        ...POT,
        liquid: col,
        level: 0.15,
        heat: 0.3,
        t,
        contents: (c, lx, ly, lrx, lry) => {
          pieces(c, lx, ly, lrx, lry, t * 0.02);
          bubbles.draw(c, col);
        },
      });
      for (const f of flying) {
        const it = ITEMS.find((i) => i.id === f.id)!;
        const k = easeInOut(f.t);
        drawItem(g, f.id, lerp(it.x, POT.cx, k), lerp(74, POT.cy + 10, k) - Math.sin(k * Math.PI) * 60, 1.1 - k * 0.5, f.t * 5);
      }
      steam.draw(g);
    },
    progress: () => s.added.size / ITEMS.length,
    isDone: () => s.added.size === ITEMS.length,
    actions: () => ITEMS.filter((it) => !s.added.has(it.id)).map((it) => ({ label: `+ ${it.name}`, run: () => add(it.id) })),
    doneTip: () => ['Lid on, low fire. Now the waiting — bigos needs days.', 'smile'],
  };
}

function days(s: State): Step {
  const DAY_LEN = 6.5;
  const WIN = 0.28;
  let day = 1;
  let phase = 0;
  let flip = 1;
  let goodToday = false;
  let spin = 0;
  let spinVel = 0;
  let lastAng: number | null = null;
  let turned = 0;
  let lastSay = 0;
  let finished = false;
  const windows = Array.from({ length: DAYS }, () => rand(0.18, 0.5));
  const steam = new Steam();
  const bubbles = new Bubbles();
  const bits = new Bits();
  const surf = potSurface({ ...POT, liquid: CABBAGE, heat: 0, t: 0, level: 0.15 });
  const win = (): [number, number] => [windows[day - 1] ?? 0.3, (windows[day - 1] ?? 0.3) + WIN];
  const inWin = (): boolean => phase >= win()[0] && phase <= win()[1];
  const say = (text: string, mood: Mood, force = false): void => {
    if (force || performance.now() - lastSay > 2200) {
      lastSay = performance.now();
      host.say(text, mood);
    }
  };
  const stir = (): void => {
    if (finished || flip < 1) return;
    sfx('stir');
    spinVel = 6;
    if (inWin()) {
      if (!goodToday) {
        goodToday = true;
        s.good++;
        sfx('spoon');
        say(['Mmm! Smell that — the flavours marry.', 'Good, from the bottom up. Like that.', 'Ach, the kiełbasa is giving everything now.', 'Perfect timing. Grandpa is already sniffing.'][day - 1] ?? 'Good!', 'proud', true);
        for (let i = 0; i < 10; i++) bits.add({ x: surf.lx + rand(-110, 110), y: surf.ly + rand(-30, 20), kind: 'spark', size: rand(5, 9), color: '#ffe3a0', max: 0.9, vy: -20 });
      }
    } else {
      s.overStir++;
      say(phase < win()[0] ? 'Not yet — let it rest and blub.' : 'Too much stirring turns it to mush, kochanie.', 'hmm');
    }
  };
  const endDay = (): void => {
    if (!goodToday) {
      s.scorched++;
      sfx('sigh');
      say('It caught on the bottom… you missed the stirring.', 'sigh', true);
      for (let i = 0; i < 8; i++) bits.add({ x: surf.lx + rand(-80, 80), y: surf.ly - 10, kind: 'puff', size: 10, color: '#6b6058', vy: -40, max: 1.4 });
    }
    if (day >= DAYS) {
      finished = true;
      phase = 1;
      host.refresh();
      return;
    }
    day++;
    phase = 0;
    flip = 0;
    goodToday = false;
    sfx('whoosh');
    host.refresh();
  };
  const angleOf = (p: Pt): number => Math.atan2((p.y - surf.ly) / (surf.lry * 1.6), (p.x - surf.lx) / surf.lrx);
  return {
    title: 'Stir it over four days',
    hint: 'Stir in circles in the pot when the gold window glows',
    tip: 'Every day we heat it again, and stir when it bubbles — not before, not after. Day by day it gets better.',
    down(p) {
      lastAng = inEllipse(p.x, p.y, surf.lx, surf.ly, surf.lrx + 30, surf.lry * 2.4) ? angleOf(p) : null;
    },
    move(p) {
      if (lastAng === null) return;
      const a = angleOf(p);
      let d = a - lastAng;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      turned += Math.abs(d);
      spin += d;
      lastAng = a;
      if (turned >= Math.PI * 1.2) {
        turned = 0;
        stir();
      }
    },
    up() {
      lastAng = null;
      turned = 0;
    },
    update(dt) {
      bits.update(dt);
      flip = Math.min(1, flip + dt * 1.8);
      spin += spinVel * dt;
      spinVel *= Math.pow(0.08, dt);
      if (!finished && flip >= 1) {
        phase += dt / DAY_LEN;
        if (phase >= 1) endDay();
      }
      s.age = clamp((day - 1 + Math.min(1, phase)) / DAYS);
      const heat = !finished && phase < 0.75 ? 0.35 : 0;
      bubbles.update(dt, surf.lx, surf.ly, surf.lrx, surf.lry, heat ? (inWin() ? 14 : 4) : 0.5, () => {
        if (Math.random() < 0.15) sfx('bubble');
      });
      steam.update(dt, POT.cx, POT.cy - 6, POT.rx * 0.7, heat ? 7 : 2);
    },
    draw(g, t) {
      // calendar
      g.save();
      g.translate(62, 66);
      g.scale(1, easeOut(flip) * 0.8 + 0.2);
      g.fillStyle = '#fbf8f1';
      roundRect(g, -42, -40, 84, 86, 10);
      g.fill();
      g.fillStyle = C.red;
      roundRect(g, -42, -40, 84, 24, 10);
      g.fill();
      g.fillRect(-42, -26, 84, 10);
      g.fillStyle = C.cream;
      g.font = '700 13px system-ui';
      g.textAlign = 'center';
      g.fillText('DAY', 0, -22);
      g.fillStyle = C.ink;
      g.font = '700 40px Georgia, serif';
      g.fillText(String(day), 0, 30);
      g.restore();
      // flavour
      g.fillStyle = 'rgba(20,10,5,0.65)';
      roundRect(g, 120, 26, 262, 46, 12);
      g.fill();
      g.fillStyle = C.cream;
      g.font = '700 16px Georgia, serif';
      g.textAlign = 'left';
      g.fillText('Flavour', 132, 55);
      for (let i = 0; i < DAYS; i++) {
        const filled = i < s.good;
        g.fillStyle = filled ? C.gold : 'rgba(246,236,214,0.25)';
        g.beginPath();
        g.arc(222 + i * 38, 49, filled ? 12 + Math.sin(t * 3 + i) : 11, 0, Math.PI * 2);
        g.fill();
        if (filled) {
          g.fillStyle = C.ink;
          g.font = '700 14px system-ui';
          g.textAlign = 'center';
          g.fillText('✓', 222 + i * 38, 54);
          g.textAlign = 'left';
        }
      }
      // day bar
      const x0 = 120;
      const w = 262;
      const y = 92;
      const sky = g.createLinearGradient(x0, 0, x0 + w, 0);
      sky.addColorStop(0, '#f6c66a');
      sky.addColorStop(0.45, '#9fd3ef');
      sky.addColorStop(0.72, '#f08a4b');
      sky.addColorStop(0.8, '#2a3a6a');
      sky.addColorStop(1, '#141c3a');
      g.fillStyle = sky;
      roundRect(g, x0, y, w, 16, 8);
      g.fill();
      const [w0, w1] = win();
      const glow = goodToday ? 0.35 : 0.6 + 0.4 * Math.sin(t * 6);
      g.strokeStyle = goodToday ? 'rgba(123,224,139,0.9)' : `rgba(255,233,168,${glow})`;
      g.lineWidth = 4;
      roundRect(g, x0 + w0 * w, y - 3, (w1 - w0) * w, 22, 8);
      g.stroke();
      const mx = x0 + clamp(phase) * w;
      g.fillStyle = phase < 0.75 ? '#ffd35a' : '#e8ecff';
      g.beginPath();
      g.arc(mx, y + 8, 10, 0, Math.PI * 2);
      g.fill();
      if (phase >= 0.75) {
        g.fillStyle = '#2a3a6a';
        g.beginPath();
        g.arc(mx + 4, y + 5, 8, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = C.cream;
      g.font = '700 15px system-ui';
      g.textAlign = 'left';
      g.fillText(phase < 0.75 ? 'reheating' : 'night: resting', x0, y + 36);
      g.textAlign = 'right';
      g.fillStyle = inWin() && !goodToday ? C.gold : C.cream;
      g.fillText(goodToday ? 'stirred ✓' : inWin() ? 'STIR NOW!' : '', x0 + w, y + 36);

      const col = stewColour(s);
      const heat = !finished && phase < 0.75 ? 0.35 : 0;
      const burnt = stewPieces(s, s.scorched * 6);
      drawPot(g, {
        ...POT,
        liquid: col,
        level: 0.15,
        heat,
        t,
        contents: (c, lx, ly, lrx, lry) => {
          burnt(c, lx, ly, lrx, lry, spin * 0.3);
          bubbles.draw(c, col);
          if (inWin() && !goodToday && !finished) {
            c.strokeStyle = `rgba(255,233,168,${0.4 + 0.3 * Math.sin(t * 6)})`;
            c.lineWidth = 4;
            c.beginPath();
            c.ellipse(lx, ly, lrx * 0.6, lry * 0.6, 0, 0, Math.PI * 2);
            c.stroke();
          }
        },
      });
      // wooden spoon in the pot
      const sa = spin * 0.6;
      const sx = surf.lx + Math.cos(sa) * surf.lrx * 0.5;
      const sy = surf.ly + Math.sin(sa) * surf.lry * 0.5;
      g.strokeStyle = '#b98149';
      g.lineWidth = 8;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + 30 + Math.cos(sa) * 20, sy - 110);
      g.stroke();
      g.fillStyle = '#a9733f';
      g.beginPath();
      g.ellipse(sx, sy, 14, 7, sa, 0, Math.PI * 2);
      g.fill();
      bits.draw(g);
      steam.draw(g);
    },
    progress: () => clamp((day - 1 + Math.min(1, phase)) / DAYS),
    isDone: () => finished,
    actions: () =>
      finished
        ? []
        : [
            { label: '🥄 Stir', enabled: () => flip >= 1, run: stir },
            { label: '⏩ Skip to tomorrow', enabled: () => flip >= 1, run: () => { phase = 1; endDay(); } },
          ],
    doneTip: (): [string, Mood] =>
      s.scorched === 0 ? ['Four days — now it is real bigos. Dark, shiny, perfect.', 'proud'] : ['Four days… a little smoky from the bottom, but it is bigos.', 'hmm'],
  };
}

export const bigos: Dish = {
  id: 'bigos',
  name: 'Bigos',
  english: 'hunter’s stew',
  steps() {
    const s: State = { added: new Set(), good: 0, scorched: 0, overStir: 0, age: 0 };
    const verdict = verdictStep({
      id: 'bigos',
      steam: { x: 170, y: 215, w: 70 },
      next: { label: 'To the Wigilia table →', primary: true, run: () => host.openDish('table') },
      evaluate: () => {
        const stirring = s.good / DAYS;
        const burnt = 1 - s.scorched / DAYS;
        const texture = 1 - Math.min(1, s.overStir / 6);
        return {
          total: 0.15 + 0.15 + 0.45 * stirring + 0.15 * burnt + 0.1 * texture,
          parts: [
            ['Cabbage', 'chopped fine', 1],
            ['Ingredients', '4 of 4', 1],
            ['Stirring', `${s.good}/${DAYS} days on time`, stirring],
            ['Bottom', s.scorched ? `burnt ${s.scorched}×` : 'never burnt', burnt],
            ['Texture', s.overStir > 3 ? 'a bit mushy' : 'chunky', texture],
          ],
        };
      },
      drawDish: (g) => {
        const col = stewColour({ ...s, age: 1 });
        const pieces = stewPieces({ ...s, age: 1 }, s.scorched * 3);
        drawBowl(g, 170, 225, 135, col, (c, rx, ry) => pieces(c, 0, 0, rx, ry, 0));
        // a slice of rye bread
        g.save();
        g.translate(325, 250);
        g.rotate(0.25);
        g.fillStyle = '#5a3a22';
        roundRect(g, -34, -44, 68, 88, 24);
        g.fill();
        g.fillStyle = '#a9835a';
        roundRect(g, -28, -38, 56, 76, 20);
        g.fill();
        const r = seeded(4);
        g.fillStyle = '#3b2416';
        for (let i = 0; i < 14; i++) {
          g.beginPath();
          g.arc(-22 + r() * 44, -30 + r() * 60, 1.5, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      },
    });
    return [chop(), fillPot(s), days(s), verdict];
  },
};
