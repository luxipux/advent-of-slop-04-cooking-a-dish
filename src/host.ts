/** Logical size of the cooking scene. The canvas scales it to fit, portrait first. */
export const W = 400;
export const H = 540;

export type Pt = { x: number; y: number };
export type Mood = 'smile' | 'hmm' | 'sigh' | 'proud';

export interface Action {
  label: string;
  primary?: boolean;
  enabled?: () => boolean;
  run: () => void;
}

/** One hands-on cooking step. Coordinates are in the W×H logical space. */
export interface Step {
  title: string;
  /** Short instruction under the scene: what to do with your finger. */
  hint: string;
  /** Babcia's tip when the step starts. */
  tip: string;
  tipMood?: Mood;
  enter?(): void;
  update?(dt: number, t: number): void;
  draw(g: CanvasRenderingContext2D, t: number): void;
  down?(p: Pt): void;
  move?(p: Pt): void;
  up?(p: Pt): void;
  /** 0..1, shown as the bar above the scene. */
  progress?(): number;
  isDone(): boolean;
  /** Babcia's remark when the step is done. */
  doneTip?(): [string, Mood];
  actions?(): Action[];
  /** Hides the generic "Next" button (the step offers its own). */
  final?: boolean;
}

export interface Dish {
  id: DishId;
  name: string;
  english: string;
  steps(): Step[];
}

export type DishId = 'pierogi' | 'barszcz' | 'bigos';

/** Connections from steps back to the page shell; set by main.ts. */
export const host = {
  say: (_text: string, _mood: Mood = 'smile'): void => {},
  refresh: (): void => {},
  next: (): void => {},
  openDish: (_id: DishId | 'table'): void => {},
  finishDish: (_id: DishId, _spoons: number): void => {},
  spoons: (): Partial<Record<DishId, number>> => ({}),
};
