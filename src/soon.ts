import { drawBoard } from './art';
import { type Step, host } from './host';

export function comingSoon(title: string, tip: string): Step {
  return {
    title,
    hint: 'This dish is coming soon',
    tip,
    tipMood: 'hmm',
    final: true,
    draw(g) {
      drawBoard(g, 40, 120, 320, 300, 0.4);
    },
    isDone: () => true,
    actions: () => [{ label: 'Back to pierogi', primary: true, run: () => host.openDish('pierogi') }],
  };
}
