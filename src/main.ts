import { babciaSvg, drawTable, wycinankiStrip } from './art';
import { setSound, sfx, soundOn } from './audio';
import { barszcz } from './barszcz';
import { bigos } from './bigos';
import { type Action, type Dish, type DishId, H, type Mood, type Pt, type Step, W, host } from './host';
import { pierogi } from './pierogi';
import { tableStep } from './table';

const dishes: Dish[] = [pierogi, barszcz, bigos];

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

app.innerHTML = `
  <header class="top">
    <div class="titlerow">
      <h1>Grandma's <em>Wigilia</em> Kitchen</h1>
      <button class="mute" type="button" aria-pressed="false"></button>
    </div>
    <nav class="dishes" aria-label="Choose a dish"></nav>
  </header>
  <section class="stage" aria-label="Kitchen">
    <div class="steprow"><span class="stepnum"></span><span class="steptitle"></span></div>
    <div class="bar" role="progressbar" aria-label="Step progress" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <p class="hint"></p>
    <div class="scene">
      <canvas></canvas>
    </div>
  </section>
  <section class="babcia">
    <div class="face"></div>
    <p class="bubble" aria-live="polite"></p>
  </section>
  <footer class="controls">
    <div class="actions"></div>
  </footer>`;

const $ = <T extends Element>(sel: string): T => {
  const el = app.querySelector<T>(sel);
  if (!el) throw new Error(`Missing ${sel}`);
  return el;
};

const nav = $<HTMLElement>('.dishes');
const stepNum = $<HTMLElement>('.stepnum');
const stepTitle = $<HTMLElement>('.steptitle');
const bar = $<HTMLElement>('.bar');
const barFill = $<HTMLElement>('.bar i');
const canvas = $<HTMLCanvasElement>('canvas');
const hint = $<HTMLElement>('.hint');
const face = $<HTMLElement>('.face');
const bubble = $<HTMLElement>('.bubble');
const mute = $<HTMLButtonElement>('.mute');
const actionsBox = $<HTMLElement>('.actions');
const g = canvas.getContext('2d');
if (!g) throw new Error('No canvas');

$<HTMLElement>('.top').style.setProperty('--strip', wycinankiStrip());

// ---------- saved spoons ----------
let spoons: Partial<Record<DishId, number>> = {};
try {
  spoons = JSON.parse(localStorage.getItem('wigilia-spoons') ?? '{}') as Partial<Record<DishId, number>>;
} catch {
  spoons = {};
}

// ---------- babcia ----------
let lastMood: Mood | null = null;
host.say = (text, mood = 'smile') => {
  if (mood !== lastMood) {
    face.innerHTML = babciaSvg(mood);
    lastMood = mood;
  }
  bubble.textContent = text;
  bubble.classList.remove('pop');
  void bubble.offsetWidth;
  bubble.classList.add('pop');
  if (mood === 'sigh') sfx('sigh');
};

// ---------- sound ----------
const renderMute = (): void => {
  mute.textContent = soundOn() ? '🔊 Sound on' : '🔇 Sound off';
  mute.setAttribute('aria-pressed', String(soundOn()));
  mute.setAttribute('aria-label', soundOn() ? 'Sound is on. Turn sound off' : 'Sound is off. Turn sound on');
};
mute.addEventListener('click', () => {
  setSound(!soundOn());
  renderMute();
  sfx('click');
});
renderMute();

// ---------- dishes and steps ----------
let current: DishId | 'table' = 'pierogi';
let steps: Step[] = [];
let index = 0;
let step: Step;
let announcedDone = false;
let buttons: { el: HTMLButtonElement; action: Action }[] = [];

function renderNav(): void {
  nav.innerHTML = '';
  const done = Object.keys(spoons).length;
  for (const d of dishes) {
    const b = document.createElement('button');
    b.type = 'button';
    const s = spoons[d.id];
    b.innerHTML = `<span>${d.name}</span><small>${s ? '🥄'.repeat(s) : d.english}</small>`;
    b.setAttribute('aria-label', `${d.name}, ${d.english}${s ? `, ${s} of 5 spoons` : ''}`);
    if (current === d.id) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => host.openDish(d.id));
    nav.append(b);
  }
  const t = document.createElement('button');
  t.type = 'button';
  t.innerHTML = `<span>Table</span><small>${done}/3 ready</small>`;
  t.setAttribute('aria-label', `Wigilia table, ${done} of 3 dishes ready`);
  t.disabled = done === 0;
  if (current === 'table') t.setAttribute('aria-current', 'true');
  t.addEventListener('click', () => host.openDish('table'));
  nav.append(t);
}

function renderActions(): void {
  actionsBox.innerHTML = '';
  const list = [...(step.actions?.() ?? [])];
  if (step.isDone() && !step.final) {
    const nextStep = steps[index + 1];
    list.push({ label: nextStep ? `Next: ${nextStep.title} →` : 'Taste it →', primary: true, run: () => host.next() });
  }
  buttons = list.map((action) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = action.label;
    if (action.primary) el.classList.add('primary');
    el.addEventListener('click', () => {
      if (action.enabled && !action.enabled()) return;
      sfx('click');
      action.run();
    });
    actionsBox.append(el);
    return { el, action };
  });
}

function startStep(i: number): void {
  index = i;
  const s = steps[i];
  if (!s) return;
  step = s;
  announcedDone = false;
  step.enter?.();
  const name = current === 'table' ? 'Wigilia' : dishes.find((d) => d.id === current)?.name ?? '';
  stepNum.textContent = current === 'table' ? 'Wigilia' : `${name} · ${i + 1}/${steps.length}`;
  stepTitle.textContent = step.title;
  hint.textContent = step.hint === '' ? ' ' : `👆 ${step.hint}`;
  canvas.setAttribute('aria-label', `${step.title}. ${step.hint}`);
  if (step.tip) host.say(step.tip, step.tipMood ?? 'smile');
  renderActions();
}

host.refresh = renderActions;
host.next = () => {
  if (index + 1 < steps.length) startStep(index + 1);
};
host.openDish = (id) => {
  current = id;
  steps = id === 'table' ? [tableStep()] : (dishes.find((d) => d.id === id)?.steps() ?? []);
  renderNav();
  startStep(0);
};
host.finishDish = (id, n) => {
  spoons[id] = Math.max(spoons[id] ?? 0, n);
  try {
    localStorage.setItem('wigilia-spoons', JSON.stringify(spoons));
  } catch {
    /* private mode: keep it in memory */
  }
  renderNav();
};
host.spoons = () => spoons;

// ---------- canvas, scaling and input ----------
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;
let cw = 0;
let ch = 0;

function resize(): void {
  const r = canvas.getBoundingClientRect();
  dpr = Math.min(2.5, window.devicePixelRatio || 1);
  cw = r.width;
  ch = r.height;
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
  scale = Math.min(cw / W, ch / H);
  ox = (cw - W * scale) / 2;
  oy = (ch - H * scale) / 2;
}
new ResizeObserver(resize).observe(canvas);

const toScene = (e: PointerEvent): Pt => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
};
let pointer: number | null = null;
canvas.addEventListener('pointerdown', (e) => {
  if (pointer !== null) return;
  pointer = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  step.down?.(toScene(e));
  e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== pointer) return;
  const events = e.getCoalescedEvents?.() ?? [e];
  for (const ev of events.length ? events : [e]) step.move?.(toScene(ev));
});
const release = (e: PointerEvent): void => {
  if (e.pointerId !== pointer) return;
  pointer = null;
  step.up?.(toScene(e));
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

// ---------- loop ----------
let prev = performance.now();
let t = 0;
function frame(now: number): void {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  t += dt;
  step.update?.(dt, t);
  if (!announcedDone && step.isDone()) {
    announcedDone = true;
    const remark = step.doneTip?.();
    if (remark) host.say(remark[0], remark[1]);
    renderActions();
  }
  const p = Math.round((step.progress?.() ?? (step.isDone() ? 1 : 0)) * 100);
  barFill.style.width = `${p}%`;
  bar.setAttribute('aria-valuenow', String(p));
  for (const b of buttons) b.el.disabled = b.action.enabled ? !b.action.enabled() : false;

  if (g && cw > 0) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawTable(g, 0, 0, cw, ch);
    g.translate(ox, oy);
    g.scale(scale, scale);
    step.draw(g, t);
  }
  requestAnimationFrame(frame);
}

host.openDish('pierogi');
resize();
requestAnimationFrame(frame);
