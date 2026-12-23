import { mount } from './game.ts';
import { GOAL, type Round } from './round.ts';

const canvas = document.querySelector('canvas')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const status = document.querySelector('#status')!;
const score = document.querySelector('#score')!;
document.querySelector('h1')!.textContent = document.title;

function report({ mode, score: count }: Readonly<Round>) {
  const running = mode === 'running';
  document.querySelector('main')!.hidden = running;
  pause.hidden = !running;
  score.textContent = `${count} / ${GOAL}`;
  score.setAttribute('aria-label', `${count} of ${GOAL} stars`);
  if (running) return;
  status.textContent = {
    ready: `Collect ${GOAL} stars and dodge the red gates`,
    paused: 'Flight paused', crashed: 'Gate hit', won: 'All stars collected!',
  }[mode];
  play.textContent = mode === 'ready' ? 'Start flight' : mode === 'paused' ? 'Resume' : 'Fly again';
  play.hidden = false;
}

try {
  const game = await mount(canvas, report);
  canvas.dataset.backend = game.backend;
  pause.onclick = () => game.send('pause');
  play.onclick = () => { game.send('confirm'); canvas.focus(); };
  // Let focused buttons keep their native keyboard activation.
  for (const button of [pause, play]) button.onkeydown = event => {
    if (event.code === 'Space' || event.code === 'Enter') event.stopPropagation();
  };
  import.meta.hot?.dispose(game.dispose);
} catch (error) {
  status.textContent = 'Could not start the game. Check WebGPU or WebGL2 support and reload.';
  console.error(error);
}
