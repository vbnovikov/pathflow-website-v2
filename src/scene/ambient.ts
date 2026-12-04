import { createAmbientLayer } from './ambient-renderer';
import {
  cinematicEnvironments, defaultEnvironments, easeEnvironment, editorialNames, environmentNames,
  environmentPreviews, sampleEnvironment, type EnvironmentName, type EnvironmentStop,
} from './environment';
import { createRenderer, createRenderLoop, fitDrawingBuffer } from './renderer';

const previewStops = environmentNames.map((name, index) => [index, name] as const);
const staticChapters = [
  ['design', 'design-title'], ['systems', 'systems-title'], ['flow', 'flow-title'],
  ['orbit', 'orbit-title'], ['resolution', 'resolution-title'],
] as const;

export function mountAmbient(root: HTMLElement, canvas: HTMLCanvasElement) {
  const manual = root.hasAttribute('data-ambient-preview');
  const cinema = manual ? null : document.querySelector<HTMLElement>('[data-cinema]');
  const stage = cinema?.querySelector<HTMLElement>('[data-stage]');
  const builder = (names: readonly (readonly [EnvironmentName, string])[]) => names.flatMap(([name, id]) => {
    const section = document.getElementById(id)?.closest('section');
    return section ? [{ name, section }] : [];
  });
  const editorial = manual ? [] : builder(editorialNames.map(name => [name, name] as const));
  const chapters = manual ? [] : builder(staticChapters);
  const occluders = manual ? [] : [...document.querySelectorAll<HTMLElement>('[data-ambient-occluder]')];
  const renderer = createRenderer(canvas);
  const layer = createAmbientLayer();
  const listeners = new AbortController();
  const { signal } = listeners;
  const compact = matchMedia('(max-width: 760px), (pointer: coarse)');
  const loop = createRenderLoop(render, compact.matches ? 22 : 30);
  const pointer = { x: 0.5, y: 0.5, strength: 0 };
  const targetPointer = { ...pointer };
  const state = { ...defaultEnvironments.opening };
  const target = { ...state };
  let stops: EnvironmentStop[] = [];
  let pinEnd = 0;
  let pinned = false;
  let visible = false;
  let lost = false;
  let needsMeasure = true;
  let needsSample = true;
  let needsSnap = true;
  let covered = false;
  let lastFrame = 0;
  let width = 1;
  let height = 1;
  let pixelBudget = 0;
  let deviceRatio = 0;

  function measure() {
    const nextWidth = Math.max(1, root.clientWidth);
    const nextHeight = Math.max(1, root.clientHeight);
    const constrained = compact.matches || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
    const nextBudget = constrained ? 180_000 : 360_000;
    const nextRatio = window.devicePixelRatio;
    if (nextWidth !== width || nextHeight !== height || nextBudget !== pixelBudget || nextRatio !== deviceRatio) {
      width = nextWidth;
      height = nextHeight;
      pixelBudget = nextBudget;
      deviceRatio = nextRatio;
      fitDrawingBuffer(renderer, width, height, pixelBudget, constrained ? 0.72 : 0.9);
      renderer.getDrawingBufferSize(layer.resolution);
    }
    if (manual) return;

    const y = window.scrollY;
    pinned = cinema?.dataset.cinematic === 'on' && !!stage;
    pinEnd = pinned && cinema && stage
      ? Math.max(0, cinema.getBoundingClientRect().top + y + cinema.offsetHeight - stage.offsetHeight - Number.parseFloat(getComputedStyle(stage).top))
      : 0;
    stops = [[pinEnd, pinned ? 'resolution' : 'opening']];
    for (const { name, section } of pinned ? editorial : [...chapters, ...editorial]) {
      const rect = section.getBoundingClientRect();
      const reach = Math.min(rect.height * 0.32, height * 0.24);
      stops.push([Math.max(stops.at(-1)![0] + 1, rect.top + y + reach - height * 0.38), name]);
    }
  }

  function sample() {
    const preview = manual ? environmentPreviews.get(root) : undefined;
    const y = window.scrollY;
    let name: EnvironmentName = 'opening';
    if (preview) name = sampleEnvironment(previewStops, preview.position, preview.states, target);
    else if (pinned && y <= pinEnd) {
      name = sampleEnvironment(cinematicEnvironments, Number(cinema?.dataset.progress ?? 0), defaultEnvironments, target);
    } else if (stops.length >= 2) name = sampleEnvironment(stops, y, defaultEnvironments, target);
    root.dataset.environment = name;
    covered = occluders.some(element => {
      const rect = element.getBoundingClientRect();
      return rect.left <= 1 && rect.top <= 1 && rect.right >= width - 1 && rect.bottom >= height - 1;
    });
  }

  function render(now: number) {
    if (!visible || document.hidden || lost) return;
    if (needsMeasure) {
      measure();
      needsMeasure = false;
    }
    if (needsSample) {
      sample();
      needsSample = false;
    }
    if (covered) {
      root.dataset.ambientOccluded = '';
      lastFrame = 0;
      needsSnap = true;
      return;
    }
    const elapsed = Math.min(48, lastFrame ? now - lastFrame : 32);
    lastFrame = now;
    const ease = needsSnap ? 1 : 1 - Math.exp(-elapsed / (Math.max(0.08, target.transition) * 280));
    const moving = easeEnvironment(state, target, ease);
    needsSnap = false;

    let pointing = false;
    const pointerEase = 1 - Math.exp(-elapsed / 110);
    for (const key of ['x', 'y', 'strength'] as const) {
      const distance = targetPointer[key] - pointer[key];
      if (Math.abs(distance) > 0.001) {
        pointer[key] += distance * pointerEase;
        pointing = true;
      } else pointer[key] = targetPointer[key];
    }

    root.dataset.ambient = 'canvas';
    root.toggleAttribute('data-ambient-occluded', state.opacity <= 0.002);
    if (state.opacity > 0.002) {
      layer.update(state, pointer.x, pointer.y, pointer.strength);
      renderer.render(layer.scene, layer.camera);
    }
    if (moving || (pointing && state.opacity > 0.002)) loop.schedule();
  }

  function updateScroll() {
    needsSample = true;
    loop.schedule();
  }

  function updateSize() {
    needsMeasure = true;
    updateScroll();
  }

  function watchVisibility() {
    if (visible && !document.hidden && !lost) {
      needsSample = true;
      needsSnap = true;
      loop.resume();
    } else {
      lastFrame = 0;
      loop.pause();
    }
  }

  function movePointer(event: PointerEvent) {
    if (event.pointerType === 'touch' || covered) return;
    const bounds = manual ? root.getBoundingClientRect() : null;
    targetPointer.x = Math.max(0, Math.min(1, (event.clientX - (bounds?.left ?? 0)) / width));
    targetPointer.y = 1 - Math.max(0, Math.min(1, (event.clientY - (bounds?.top ?? 0)) / height));
    targetPointer.strength = 1;
    if (state.opacity > 0.002) loop.schedule();
  }

  function leavePointer() {
    targetPointer.strength = 0;
    if (state.opacity > 0.002) loop.schedule();
  }

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    watchVisibility();
  });
  const dimensions = new ResizeObserver(updateSize);
  loop.pause();
  dimensions.observe(root);
  if (cinema) dimensions.observe(cinema);
  for (const { section } of [...chapters, ...editorial]) dimensions.observe(section);
  for (const occluder of occluders) dimensions.observe(occluder);
  visibility.observe(root);

  const pointerSurface = manual ? root.parentElement : document.documentElement;
  pointerSurface?.addEventListener('pointermove', movePointer, { passive: true, signal });
  pointerSurface?.addEventListener('pointerleave', leavePointer, { signal });
  window.addEventListener('blur', leavePointer, { signal });
  if (!manual) window.addEventListener('scroll', updateScroll, { passive: true, signal });
  cinema?.addEventListener('cinema-progress', updateScroll, { signal });
  root.addEventListener('ambient-preview', updateScroll, { signal });
  compact.addEventListener('change', updateSize, { signal });
  document.addEventListener('visibilitychange', watchVisibility, { signal });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    delete root.dataset.ambientOccluded;
    root.dataset.ambient = 'static';
    watchVisibility();
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    pixelBudget = 0;
    needsMeasure = true;
    watchVisibility();
  }, { signal });

  return () => {
    listeners.abort();
    loop.pause();
    visibility.disconnect();
    dimensions.disconnect();
    layer.dispose();
    renderer.dispose();
    canvas.width = 1;
    canvas.height = 1;
    delete root.dataset.ambientOccluded;
    delete root.dataset.environment;
    root.dataset.ambient = 'static';
  };
}
