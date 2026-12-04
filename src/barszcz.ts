import type { Dish } from './host';
import { comingSoon } from './soon';

export const barszcz: Dish = {
  id: 'barszcz',
  name: 'Barszcz',
  english: 'beet soup',
  steps: () => [comingSoon('Barszcz z uszkami', 'The beets are still in the cellar. Pierogi first, kochanie!')],
};
