import type { Action } from '../runtime.ts';

export const GOAL = 7;
export const TICKS = 72;
type Mode = 'ready' | 'running' | 'paused' | 'crashed' | 'won';

export function fresh() {
  return { mode: 'ready' as Mode, lane: 0, score: 0, ticks: 0 };
}
export type Round = ReturnType<typeof fresh>;

// Each pair is a star and a barrier. Lanes run from -1 to 1.
const course = [[0, 1], [-1, 0], [0, -1], [1, 0], [1, -1], [0, 1], [-1, 1], [0, -1]] as const;
export function row(index: number) {
  const [star, wall] = course[index % course.length]!;
  return { star, wall };
}

export function act(game: Round, action: Action) {
  if (action === 'suspend' || action === 'pause') {
    if (game.mode === 'running') game.mode = 'paused';
    else if (game.mode === 'paused' && action === 'pause') game.mode = 'running';
    return;
  }
  if (game.mode === 'crashed' || game.mode === 'won') Object.assign(game, fresh());
  game.mode = 'running';
  if (action === 'left') game.lane = Math.max(-1, game.lane - 1);
  if (action === 'right') game.lane = Math.min(1, game.lane + 1);
}

export function step(game: Round) {
  if (game.mode !== 'running') return;
  game.ticks++;
  if (game.ticks % TICKS !== 0) return;
  const gate = row(game.ticks / TICKS - 1);
  if (game.lane === gate.wall) game.mode = 'crashed';
  if (game.lane === gate.star) {
    game.score++;
    if (game.score === GOAL) game.mode = 'won';
  }
}
