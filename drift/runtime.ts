import { createRenderer, InputSource, startLoop, type RendererApi } from '@driftengine/core';

export type Action = 'left' | 'right' | 'confirm' | 'pause' | 'suspend';
interface Game {
  act(action: Action): void;
  step(dt: number): void;
  draw(alpha: number): void;
  dispose?(): void;
}

const keys: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'confirm', Space: 'confirm', Escape: 'pause', KeyP: 'pause',
};

/** One canvas and one fixed clock for the web, packaged WebViews and the native host. */
export async function runGame(canvas: HTMLCanvasElement, create: (renderer: RendererApi) => Game) {
  const { renderer, backend } = await createRenderer(canvas, { maxDevicePixelRatio: 1.75 }, { splash: false });
  renderer.resize();
  const game = create(renderer);
  const input = new InputSource(canvas, Object.keys(keys), { autoPoll: false });
  const resize = () => renderer.resize();
  const suspend = () => game.act('suspend');
  const visibility = () => { if (document.hidden) suspend(); };
  const pointer = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const { left, width } = canvas.getBoundingClientRect();
    game.act(event.clientX < left + width / 2 ? 'left' : 'right');
  };
  input.subscribe({ onKeyDown(code) {
    const action = keys[code];
    if (action) game.act(action);
  } });
  canvas.addEventListener('pointerdown', pointer);
  window.addEventListener('resize', resize);
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', visibility);

  let stick = 0;
  const stop = startLoop({
    simulate(dt) {
      input.poll();
      const pad = input.pad(0);
      const x = pad?.axis('leftX') ?? 0;
      const direction = Math.abs(x) > 0.55 ? Math.sign(x) : 0;
      if (pad?.pressed('start')) game.act('pause');
      else if (pad?.pressed('faceDown')) game.act('confirm');
      else if (pad?.pressed('dpadLeft') || (direction === -1 && stick !== -1)) game.act('left');
      else if (pad?.pressed('dpadRight') || (direction === 1 && stick !== 1)) game.act('right');
      stick = direction;
      game.step(dt);
    },
    render: game.draw,
    shouldSimulate: () => !document.hidden,
  }, { fixedDt: 1 / 60, maxFrameTime: 0.1 });

  return {
    backend,
    send: game.act,
    dispose() {
      stop();
      input.dispose();
      canvas.removeEventListener('pointerdown', pointer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', suspend);
      document.removeEventListener('visibilitychange', visibility);
      game.dispose?.();
      renderer.dispose();
    },
  };
}
