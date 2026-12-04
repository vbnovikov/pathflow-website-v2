import { Scene, Vector2 } from 'three';
import { createCamera, positionCamera, resizeCamera } from './camera';
import { createRenderer, createRenderLoop, fitDrawingBuffer } from './renderer';
import { sceneFrames } from './scene-frame';
import { createTerrain } from './terrain';

const pixelBudget = 1_050_000;

export function mountScene(stage: HTMLElement, artwork: HTMLElement, canvas: HTMLCanvasElement) {
  const field = canvas.parentElement;
  let disposeRenderer: (() => void) | undefined;

  function start() {
    disposeRenderer?.();
    const sharedFrame = sceneFrames.get(stage);
    if (!sharedFrame) return;
    const renderer = createRenderer(canvas);
    const scene = new Scene();
    const camera = createCamera();
    const terrain = createTerrain(schedule);
    const drawingSize = new Vector2();
    scene.add(terrain.mesh);

    let visible = false;
    let lost = false;
    const loop = createRenderLoop(render, 30);
    loop.pause();

    function schedule() {
      if (visible && !lost && !document.hidden) loop.schedule();
    }

    function render() {
      if (!sharedFrame || !visible || lost || document.hidden) return;
      positionCamera(camera, sharedFrame);
      terrain.update(sharedFrame);
      renderer.render(scene, camera);
    }

    function resize() {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;
      fitDrawingBuffer(renderer, width, height, pixelBudget, 1.4);
      resizeCamera(camera, width, height);
      terrain.resize(camera, renderer.getDrawingBufferSize(drawingSize));
      schedule();
    }

    function onVisibility() {
      if (visible && !lost && !document.hidden) loop.resume();
      else loop.pause();
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      onVisibility();
    });
    const dimensions = new ResizeObserver(resize);
    const onLoss = (event: Event) => {
      event.preventDefault();
      lost = true;
      field?.removeAttribute('data-webgl');
      artwork.dataset.render = 'fallback';
      loop.pause();
    };

    disposeRenderer = () => {
      loop.pause();
      intersection.disconnect();
      dimensions.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onLoss);
      canvas.removeEventListener('webglcontextrestored', restart);
      delete sharedFrame.onPaint;
      field?.removeAttribute('data-webgl');
      artwork.dataset.render = 'fallback';
      terrain.dispose();
      renderer.dispose();
    };

    resize();
    sharedFrame.onPaint = schedule;
    intersection.observe(stage);
    dimensions.observe(stage);
    document.addEventListener('visibilitychange', onVisibility);
    canvas.addEventListener('webglcontextlost', onLoss);
    canvas.addEventListener('webglcontextrestored', restart);
    field?.setAttribute('data-webgl', '');
    artwork.dataset.render = 'webgl';
  }

  function restart() {
    try {
      start();
    } catch {
      disposeRenderer?.();
      artwork.dataset.render = 'fallback';
    }
  }

  restart();
  return () => disposeRenderer?.();
}
