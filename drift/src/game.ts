import { runGame } from '../runtime.ts';
import { act, fresh, step, type Round } from './round.ts';
import { createScene } from './scene.ts';

// The native Linux host supplies only a canvas. Browser shells can also show HTML controls.
export function mount(canvas: HTMLCanvasElement, report?: (game: Readonly<Round>) => void) {
  return runGame(canvas, renderer => {
    const game = fresh();
    const draw = createScene(renderer, canvas);
    let lastMode: Round['mode'] | undefined;
    let lastScore = -1;
    return {
      act: action => act(game, action),
      step: () => step(game),
      draw(alpha) {
        draw(game, alpha);
        if (game.mode !== lastMode || game.score !== lastScore) {
          report?.(game);
          lastMode = game.mode;
          lastScore = game.score;
        }
      },
    };
  });
}
