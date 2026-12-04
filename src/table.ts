import { drawPlate } from './art';
import type { Step } from './host';

export function tableStep(): Step {
  return {
    title: 'The Wigilia table',
    hint: '',
    tip: 'Sit, sit! First the opłatek, then we eat.',
    final: true,
    draw(g) {
      drawPlate(g, 200, 270, 150, 60);
    },
    isDone: () => true,
  };
}
