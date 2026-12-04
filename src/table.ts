import { Bits, C, Steam, drawBowl, drawPlate, drawSpoon, roundRect } from './art';
import { RUBY, uszko } from './barszcz';
import { type State as BigosState, stewColour, stewPieces } from './bigos';
import { type Action, type DishId, type Mood, type Step, host } from './host';
import { pierog } from './pierogi';
import { rand, seeded } from './util';

type G = CanvasRenderingContext2D;

const NAMES: Record<DishId, string> = { pierogi: 'Pierogi', barszcz: 'Barszcz', bigos: 'Bigos' };

/** The reward: the Wigilia table with whatever has been cooked, under the first star. */
export function tableStep(): Step {
  const snow = new Bits();
  const steam = new Steam();
  const sparks = new Bits();
  let acc = 0;
  const bigosState: BigosState = { added: new Set(['kraut', 'kielbasa', 'mushrooms', 'prunes']), good: 4, scorched: 0, overStir: 0, age: 1 };
  const bigosPieces = stewPieces(bigosState, 0);
  const done = (): DishId[] => (Object.keys(host.spoons()) as DishId[]).filter((d) => d in NAMES);
  const all = (): boolean => done().length === 3;

  const spoonsUnder = (g: G, id: DishId, x: number, y: number): void => {
    const n = host.spoons()[id] ?? 0;
    for (let i = 0; i < 5; i++) drawSpoon(g, x - 40 + i * 20, y, 0.75, i < n);
  };
  const missing = (g: G, id: DishId, x: number, y: number): void => {
    drawPlate(g, x, y, 70, 30);
    g.fillStyle = 'rgba(42,26,18,0.6)';
    g.font = '700 16px Georgia, serif';
    g.textAlign = 'center';
    g.fillText(NAMES[id], x, y + 1);
    g.font = '600 12px system-ui';
    g.fillText('still cooking', x, y + 17);
  };

  return {
    title: 'The Wigilia table',
    hint: '',
    tip: '',
    final: true,
    enter() {
      const n = done().length;
      const line: [string, Mood] = all()
        ? ['The first star! Sit, sit — first we break the opłatek. Wesołych Świąt, kochanie!', 'proud']
        : [`${3 - n === 1 ? 'One more dish' : `${3 - n} more dishes`} and the first star can come.`, 'smile'];
      host.say(line[0], line[1]);
    },
    update(dt) {
      acc += dt * 14;
      while (acc >= 1) {
        acc -= 1;
        snow.add({ x: rand(112, 288), y: 22, vx: rand(-8, 8), vy: rand(18, 34), size: rand(1, 2.4), color: '#ffffff', max: 5 });
      }
      snow.list = snow.list.filter((b) => b.y < 146);
      snow.update(dt);
      steam.update(dt, 200, 300, 140, all() ? 6 : 3);
      if (all() && Math.random() < dt * 3) sparks.add({ x: 200 + rand(-14, 14), y: 60 + rand(-14, 14), kind: 'spark', size: rand(4, 8), color: '#fff6c8', max: 0.8 });
      sparks.update(dt);
    },
    draw(g, t) {
      // window with snow and the first star
      g.save();
      roundRect(g, 104, 14, 192, 136, 10);
      const sky = g.createLinearGradient(0, 14, 0, 150);
      sky.addColorStop(0, '#0b1433');
      sky.addColorStop(1, '#2a3f7a');
      g.fillStyle = sky;
      g.fill();
      g.clip();
      g.fillStyle = '#e9f0ff';
      g.beginPath();
      g.ellipse(200, 160, 140, 26, 0, 0, Math.PI * 2);
      g.fill();
      const tiny = seeded(12);
      for (let i = 0; i < 18; i++) {
        g.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(t * 2 + i)})`;
        g.beginPath();
        g.arc(110 + tiny() * 180, 18 + tiny() * 60, 0.8, 0, Math.PI * 2);
        g.fill();
      }
      const bright = all() ? 1 : 0.35;
      const sr = (all() ? 9 : 6) + Math.sin(t * 3) * 1.5;
      g.fillStyle = `rgba(255,246,200,${bright})`;
      g.shadowColor = '#fff3b0';
      g.shadowBlur = all() ? 24 : 6;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? sr * 0.4 : sr * 1.6;
        g.lineTo(200 + Math.cos(a) * r, 60 + Math.sin(a) * r);
      }
      g.fill();
      g.shadowBlur = 0;
      snow.draw(g);
      sparks.draw(g);
      g.restore();
      g.strokeStyle = '#f6ecd6';
      g.lineWidth = 6;
      roundRect(g, 104, 14, 192, 136, 10);
      g.stroke();
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(200, 14);
      g.lineTo(200, 150);
      g.moveTo(104, 82);
      g.lineTo(296, 82);
      g.stroke();
      if (all()) {
        g.fillStyle = C.gold;
        g.font = 'italic 700 26px Georgia, serif';
        g.textAlign = 'center';
        g.fillText('Wesołych Świąt!', 200, 132);
      }

      // tablecloth with a little hay peeking out underneath
      g.fillStyle = '#fbf8f1';
      g.beginPath();
      g.moveTo(0, 170);
      g.lineTo(400, 170);
      g.lineTo(400, 540);
      g.lineTo(0, 540);
      g.closePath();
      g.fill();
      g.fillStyle = '#efe6d2';
      for (let x = 0; x < 400; x += 20) {
        g.beginPath();
        g.arc(x + 10, 170, 10, Math.PI, 0);
        g.fill();
      }
      g.strokeStyle = 'rgba(200,190,170,0.5)';
      g.lineWidth = 1;
      for (let x = 20; x < 400; x += 40) {
        g.beginPath();
        g.moveTo(x, 180);
        g.lineTo(x, 540);
        g.stroke();
      }
      g.strokeStyle = '#d9b44a';
      g.lineWidth = 2;
      const hay = seeded(3);
      for (let i = 0; i < 9; i++) {
        const x = 20 + hay() * 70;
        g.beginPath();
        g.moveTo(x, 540);
        g.lineTo(x + (hay() - 0.5) * 20, 512 + hay() * 10);
        g.stroke();
      }

      // candle and opłatek
      g.fillStyle = '#f2e6c8';
      roundRect(g, 191, 180, 18, 46, 4);
      g.fill();
      g.fillStyle = C.red;
      g.fillRect(186, 222, 28, 8);
      const fl = Math.sin(t * 13) * 1.5;
      const flame = g.createRadialGradient(200, 172, 1, 200, 170, 22);
      flame.addColorStop(0, 'rgba(255,240,180,0.95)');
      flame.addColorStop(1, 'rgba(255,200,90,0)');
      g.fillStyle = flame;
      g.beginPath();
      g.arc(200, 170, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffd35a';
      g.beginPath();
      g.ellipse(200 + fl * 0.4, 170, 4, 9, fl * 0.04, 0, Math.PI * 2);
      g.fill();
      drawPlate(g, 312, 214, 52, 22);
      g.fillStyle = '#fffdf6';
      roundRect(g, 284, 202, 56, 24, 2);
      g.fill();
      g.strokeStyle = 'rgba(200,190,160,0.9)';
      g.lineWidth = 1;
      g.strokeRect(288, 205, 48, 18);
      g.beginPath();
      g.moveTo(312, 207);
      g.lineTo(312, 221);
      g.moveTo(305, 214);
      g.lineTo(319, 214);
      g.stroke();
      // the empty plate for an unexpected guest
      drawPlate(g, 82, 214, 56, 24);
      g.fillStyle = 'rgba(42,26,18,0.6)';
      g.font = '600 12px system-ui';
      g.textAlign = 'center';
      g.fillText('for a guest', 82, 252);

      const has = (id: DishId): boolean => (host.spoons()[id] ?? 0) > 0;
      // pierogi
      if (has('pierogi')) {
        drawPlate(g, 104, 318, 92, 40);
        for (let i = 0; i < 5; i++) pierog(g, 66 + (i % 3) * 36 + (i >= 3 ? 18 : 0), 306 + (i >= 3 ? 18 : 0), 22, -0.1 + i * 0.07, { fill: 'ruskie', cooked: 1 });
        spoonsUnder(g, 'pierogi', 104, 384);
      } else missing(g, 'pierogi', 104, 318);
      // barszcz
      if (has('barszcz')) {
        drawBowl(g, 298, 306, 84, RUBY, (c) => {
          uszko(c, -22, -2, 0.32, 2, 1, t);
          uszko(c, 22, 4, 0.32, 2, 1, t);
        });
        spoonsUnder(g, 'barszcz', 298, 384);
      } else missing(g, 'barszcz', 298, 318);
      // bigos
      if (has('bigos')) {
        drawBowl(g, 200, 440, 96, stewColour(bigosState), (c, rx, ry) => bigosPieces(c, 0, 0, rx, ry, 0));
        spoonsUnder(g, 'bigos', 200, 522);
      } else missing(g, 'bigos', 200, 450);
      steam.draw(g);
    },
    isDone: () => true,
    actions: () => {
      const list: Action[] = (['pierogi', 'barszcz', 'bigos'] as DishId[])
        .filter((id) => !(host.spoons()[id] ?? 0))
        .map((id) => ({ label: `Cook ${NAMES[id]}`, primary: true, run: () => host.openDish(id) }));
      return list;
    },
  };
}
