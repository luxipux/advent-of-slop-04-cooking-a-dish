import { C, Steam, drawSpoon, roundRect } from './art';
import { sfx } from './audio';
import { type Action, type DishId, type Mood, type Step, host } from './host';
import { clamp } from './util';

type G = CanvasRenderingContext2D;
export type Part = [name: string, value: string, score: number];

export interface Evaluation {
  total: number;
  parts: Part[];
  /** A dish-specific remark, or null for the general one. */
  line?: (spoons: number) => [string, Mood] | null;
}

/** Babcia tastes: spoons appear one by one, then a one-line verdict and the breakdown. */
export function verdictStep(o: {
  id: DishId;
  evaluate: () => Evaluation;
  drawDish: (g: G, t: number) => void;
  steam: { x: number; y: number; w: number };
  next: Action;
}): Step {
  let age = 0;
  let shown = 0;
  let spoons = 1;
  let ev: Evaluation = { total: 0, parts: [] };
  const steam = new Steam();
  return {
    title: 'Babcia tastes',
    hint: '',
    tip: 'Let me taste…',
    tipMood: 'hmm',
    final: true,
    enter() {
      ev = o.evaluate();
      spoons = clamp(Math.round(ev.total * 5), 1, 5);
      host.finishDish(o.id, spoons);
    },
    update(dt) {
      age += dt;
      steam.update(dt, o.steam.x, o.steam.y, o.steam.w, 7);
      const n = Math.min(5, Math.floor((age - 0.6) / 0.45) + 1);
      if (age > 0.6 && n > shown) {
        shown = n;
        if (shown <= spoons) sfx('spoon');
        if (shown === 5) {
          const worst = ev.parts.reduce((a, b) => (b[2] < a[2] ? b : a));
          const line: [string, Mood] =
            ev.line?.(spoons) ??
            (spoons >= 5
              ? ['Mmm… just like my mother’s. Next year you cook Wigilia!', 'proud']
              : spoons === 4
                ? [`Very good! Only the ${worst[0].toLowerCase()} — a little more care.`, 'smile']
                : spoons === 3
                  ? [`Edible. Grandpa will eat it anyway. Watch the ${worst[0].toLowerCase()}.`, 'hmm']
                  : ['Oj, oj… we try again, yes?', 'sigh']);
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
      o.drawDish(g, t);
      steam.draw(g);
      g.fillStyle = 'rgba(20,10,5,0.65)';
      roundRect(g, 14, 336, 372, 196, 14);
      g.fill();
      ev.parts.forEach(([name, val, sc], n) => {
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
    actions: () => [{ label: 'Cook again', run: () => host.openDish(o.id) }, o.next],
  };
}
