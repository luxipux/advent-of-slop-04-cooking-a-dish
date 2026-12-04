import type { Dish } from './host';
import { comingSoon } from './soon';

export const bigos: Dish = {
  id: 'bigos',
  name: 'Bigos',
  english: 'hunter’s stew',
  steps: () => [comingSoon('Bigos', 'Bigos needs days. Grandpa is still bringing the sauerkraut.')],
};
