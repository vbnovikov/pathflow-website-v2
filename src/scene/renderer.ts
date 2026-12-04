import { WebGLRenderer } from 'three';

export function createRenderer(canvas: HTMLCanvasElement, antialias = false) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

export function fitDrawingBuffer(renderer: WebGLRenderer, width: number, height: number, pixelBudget: number, maxRatio: number) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio, Math.sqrt(pixelBudget / (width * height))));
  renderer.setSize(width, height, false);
}

export function createRenderLoop(draw: (now: number) => void, fps: number) {
  const interval = 1000 / fps;
  let frame = 0;
  let last = -Infinity;
  let paused = false;

  function schedule() {
    if (!frame && !paused) frame = requestAnimationFrame(render);
  }

  function render(now: number) {
    frame = 0;
    if (now - last < interval - 1) {
      schedule();
      return;
    }
    last = now;
    draw(now);
  }

  return {
    schedule,
    pause() {
      paused = true;
      cancelAnimationFrame(frame);
      frame = 0;
      last = -Infinity;
    },
    resume() {
      paused = false;
      schedule();
    },
  };
}
