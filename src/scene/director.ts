import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { expandedSources, photoPlanes } from './assets';
import { trackPointer } from './pointer';
import { copyNames, defaultSequence, studyNames, type CopyPose, type PlanePose, type SequenceSettings, type StudyPose } from './sequence';
import { sceneFrames, type LiveFrame } from './scene-frame';

gsap.registerPlugin(ScrollTrigger);

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const smooth = (t: number) => t * t * (3 - 2 * t);

function blend<T extends Record<string, number>>(target: T, from: T, to: T, amount: number) {
  for (const key in target) target[key] = mix(from[key], to[key], amount) as T[typeof key];
}

function blendCopy(out: CopyPose, from: CopyPose, to: CopyPose, t: number) {
  blend(out, from, to, smooth(t));
  if (from.opacity === to.opacity) return;
  // Keep the text legible on its own composition while the photographs move underneath.
  const visibilityProgress = to.opacity > from.opacity ? clamp((t - 0.45) / 0.51) : clamp((t - 0.05) / 0.54);
  out.opacity = mix(from.opacity, to.opacity, smooth(visibilityProgress));
}

export function mountDirector(root: HTMLElement, manual = false) {
  const stage = root.querySelector<HTMLElement>('[data-stage]');
  if (!stage) return;
  const surface = stage;
  let settings = defaultSequence;
  let progress = 0;
  let width = 1;
  let height = 1;
  let raf = 0;
  let lastPointerFrame = 0;
  let scroll: ScrollTrigger | undefined;
  let easeTo: ReturnType<typeof gsap.quickTo> | undefined;
  let lastChapter = '';

  const overlays = copyNames.map(name => {
    const element = stage.querySelector<HTMLElement>(`[data-copy="${name}"]`);
    return {
      name,
      element,
      actions: element?.querySelector<HTMLElement>('[data-copy-actions]') ?? null,
      pose: { ...settings.frames[0]!.copy[name] },
    };
  });
  const studies = studyNames.map(name => ({
    name,
    element: stage.querySelector<HTMLElement>(`[data-study="${name}"]`),
    pose: { ...settings.frames[0]!.studies[name] },
  }));
  const openingProducts = stage.querySelector<HTMLElement>('[data-opening-products]');
  const graphics = stage.querySelector<HTMLElement>('[data-scene]');
  const expansions = [
    { name: 'ocean', at: 0.28, srcset: expandedSources.ocean },
    { name: 'earth', at: 0.64, srcset: expandedSources.earth },
  ].map(asset => ({ ...asset, image: stage.querySelector<HTMLImageElement>(`[data-photo="${asset.name}"] img`) }));
  const planes = photoPlanes.flatMap(({ name, ratio }) => {
    const element = stage.querySelector<HTMLElement>(`[data-photo="${name}"]`);
    if (!element) return [];
    return [{ name, ratio, element, pose: { ...settings.frames[0]!.planes[name] } }];
  });
  const frame: LiveFrame = {
    camera: { ...settings.frames[0]!.camera },
    field: { ...settings.frames[0]!.field },
    pointer: { x: 0, y: 0, strength: 0 },
    photo: { x: 0, y: 0, width: 1, height: 1, angle: 0, mask: 0, opacity: 0, left: 0, top: 0, right: 1, bottom: 1 },
    density: settings.density,
    warp: settings.warp,
    pointerRadius: settings.pointerRadius,
    time: 0,
  };

  function paintPlane(element: HTMLElement, pose: PlanePose, ratio: number) {
    const w = width * pose.width * 0.01;
    const h = height * pose.height * 0.01;
    const baseHeight = width / ratio;
    const scale = Math.max(w / width, h / baseHeight) * pose.scale;
    const offsetX = (width * scale - w) * pose.cropX;
    const offsetY = (baseHeight * scale - h) * pose.cropY;
    const cameraDriftX = frame.camera.x * pose.depth * 27;
    const cameraDriftY = frame.camera.y * pose.depth * 19;
    const x = width * pose.x * 0.01 - offsetX + frame.pointer.x * settings.pointer * pose.depth * 12 - cameraDriftX;
    const y = height * pose.y * 0.01 - offsetY - frame.pointer.y * settings.pointer * pose.depth * 9 - cameraDriftY;
    element.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${pose.angle.toFixed(2)}deg) scale(${scale.toFixed(5)})`;
    element.style.opacity = pose.opacity.toFixed(3);
    element.style.zIndex = String(Math.round(pose.layer));
    element.style.visibility = pose.opacity < 0.004 ? 'hidden' : '';
    const left = offsetX / scale;
    const top = offsetY / scale;
    const right = (offsetX + w) / scale;
    const bottom = (offsetY + h) / scale;
    const notch = pose.mask * 0.01;
    const stepX = w / scale * notch;
    const stepY = h / scale * notch;
    element.style.setProperty('--photo-crop', `polygon(${left}px ${top}px,${right}px ${top}px,${right}px ${bottom - stepY}px,${right - stepX}px ${bottom - stepY}px,${right - stepX}px ${bottom}px,${left + stepX}px ${bottom}px,${left + stepX}px ${bottom - stepY * 1.35}px,${left}px ${bottom - stepY * 1.35}px)`);

    if (element.dataset.photo === 'mountains') {
      frame.photo.x = x / width;
      frame.photo.y = y / height;
      frame.photo.width = scale;
      frame.photo.height = baseHeight * scale / height;
      frame.photo.angle = pose.angle * Math.PI / 180;
      frame.photo.mask = notch;
      frame.photo.opacity = pose.opacity;
      frame.photo.left = left / width;
      frame.photo.top = top / baseHeight;
      frame.photo.right = right / width;
      frame.photo.bottom = bottom / baseHeight;
    }
  }

  function paintCopy(element: HTMLElement | null, pose: CopyPose) {
    if (!element) return;
    const unit = element.dataset.copy === 'intro' ? 'px' : '%';
    element.style.setProperty('--copy-x', `${pose.x.toFixed(2)}${unit}`);
    element.style.setProperty('--copy-y', `${pose.y.toFixed(2)}${unit}`);
    element.style.setProperty('--copy-opacity', pose.opacity.toFixed(3));
  }

  function paintStudy(element: HTMLElement | null, pose: StudyPose) {
    if (!element) return;
    element.style.setProperty('--study-x', `${pose.x.toFixed(2)}%`);
    element.style.setProperty('--study-y', `${pose.y.toFixed(2)}%`);
    element.style.setProperty('--study-width', `${pose.width.toFixed(2)}%`);
    element.style.setProperty('--study-opacity', pose.opacity.toFixed(3));
    element.style.visibility = pose.opacity < 0.004 ? 'hidden' : '';
    if (element.hasAttribute('data-source-editor')) element.toggleAttribute('data-editor-revealed', pose.opacity >= 0.55);
    if (element.dataset.study === 'acquisitions') {
      const revealed = pose.opacity >= 0.55;
      element.toggleAttribute('data-acquisition-revealed', revealed);
      if (revealed) {
        element.style.setProperty('--notification-x', `${(frame.pointer.x * settings.pointer * 3.5).toFixed(2)}px`);
        element.style.setProperty('--notification-y', `${(-frame.pointer.y * settings.pointer * 2.4).toFixed(2)}px`);
      }
    }
  }

  function toggleLinks(element: HTMLElement | null, visible: boolean) {
    if (!element || element.inert === !visible || (!visible && element.contains(document.activeElement))) return;
    element.inert = !visible;
  }

  function paint() {
    const frames = settings.frames;
    let index = 1;
    while (index < frames.length - 1 && progress > frames[index]!.at) index++;
    const from = frames[index - 1]!;
    const to = frames[index]!;
    const t = clamp((progress - from.at) / Math.max(0.001, to.at - from.at));
    // Rest at each composition so changes of direction retain a continuous velocity.
    const motion = smooth(t);
    blend(frame.camera, from.camera, to.camera, motion);
    blend(frame.field, from.field, to.field, motion);
    for (const { name, element, pose, ratio } of planes) {
      blend(pose, from.planes[name], to.planes[name], motion);
      paintPlane(element, pose, ratio);
    }
    for (const { name, element, actions, pose } of overlays) {
      blendCopy(pose, from.copy[name], to.copy[name], t);
      paintCopy(element, pose);
      toggleLinks(actions, pose.opacity > 0.42);
    }
    for (const { name, element, pose } of studies) {
      blend(pose, from.studies[name], to.studies[name], motion);
      if (from.studies[name].opacity !== to.studies[name].opacity) {
        const reveal = to.studies[name].opacity > from.studies[name].opacity ? clamp((t - 0.24) / 0.69) : clamp((t - 0.04) / 0.76);
        pose.opacity = mix(from.studies[name].opacity, to.studies[name].opacity, smooth(reveal));
      }
      paintStudy(element, pose);
    }
    const returnMotion = to.id === 'return' ? motion : 0;
    const openingHold = frames.find(frame => frame.id === 'opening-hold')?.at ?? 0.035;
    const opening = to.id === 'return'
      ? smooth(clamp((t - 0.45) / 0.55))
      : 1 - smooth(clamp((progress - openingHold) / 0.095));
    if (openingProducts) {
      openingProducts.style.setProperty('--copy-opacity', opening.toFixed(3));
      toggleLinks(openingProducts, opening > 0.42);
    }
    for (const { at, srcset, image } of expansions) {
      if (!image || progress < at || image.srcset) continue;
      image.sizes = '(min-width: 950px) 52vw, 75vw';
      image.srcset = srcset;
    }
    surface.style.setProperty('--mist', frame.field.mist.toFixed(3));
    surface.style.setProperty('--analysis', frame.field.analysis.toFixed(3));
    surface.style.setProperty('--grid', frame.field.grid.toFixed(3));
    surface.style.setProperty('--opening-detail', opening.toFixed(3));
    for (const key of ['draft', 'current', 'route', 'map'] as const) {
      graphics?.style.setProperty(`--${key}`, frame.field[key].toFixed(3));
    }
    graphics?.toggleAttribute('data-relief', frame.field.analysis > 0.14);
    frame.time = progress * (1 - returnMotion) * 12 * settings.speed;
    const displayedProgress = progress.toFixed(4);
    if (root.dataset.progress !== displayedProgress) {
      root.dataset.progress = displayedProgress;
      root.dispatchEvent(new Event('cinema-progress'));
    }
    const chapter = t >= 0.55 ? to.chapter : from.chapter;
    if (chapter !== lastChapter) {
      lastChapter = chapter;
      root.dataset.chapter = chapter;
    }
    frame.onPaint?.();
  }

  function setProgress(value: number) {
    progress = clamp(value);
    paint();
  }

  function measure() {
    width = Math.max(1, surface.clientWidth);
    height = Math.max(1, surface.clientHeight);
    for (const { element, ratio } of planes) {
      element.style.setProperty('--plane-width', `${width}px`);
      element.style.setProperty('--plane-height', `${width / ratio}px`);
    }
    paint();
  }

  function tickPointer(timestamp: number) {
    raf = 0;
    if (document.hidden) { lastPointerFrame = 0; return; }
    const elapsed = Math.min(40, timestamp - (lastPointerFrame || timestamp - 16));
    const amount = 1 - Math.exp(-elapsed * 0.006);
    lastPointerFrame = timestamp;
    frame.pointer.x = mix(frame.pointer.x, pointer.target.x, amount);
    frame.pointer.y = mix(frame.pointer.y, pointer.target.y, amount);
    frame.pointer.strength = mix(frame.pointer.strength, Number(pointer.active), amount);
    paint();
    if (Math.abs(frame.pointer.x - pointer.target.x) + Math.abs(frame.pointer.y - pointer.target.y)
      + Math.abs(frame.pointer.strength - Number(pointer.active)) > 0.002) {
      schedulePointer();
    } else {
      lastPointerFrame = 0;
    }
  }
  function schedulePointer() {
    if (!raf) raf = requestAnimationFrame(tickPointer);
  }
  const pointer = trackPointer(surface, schedulePointer);
  const resetFocus = () => queueMicrotask(() => {
    if (sceneFrames.has(surface)) paint();
  });
  const observer = new ResizeObserver(() => {
    if (scroll && (width !== surface.clientWidth || height !== surface.clientHeight)) scroll.refresh();
    else if (!scroll) measure();
  });
  const clock = { progress: 0 };
  root.dataset.cinematic = 'on';
  root.style.setProperty('--cinema-travel', `${settings.travel}svh`);
  sceneFrames.set(surface, frame);
  measure();
  observer.observe(surface);
  surface.addEventListener('focusout', resetFocus);

  if (!manual) {
    // Ease the visual clock only, including wheel inputs immediately after initialization.
    easeTo = gsap.quickTo(clock, 'progress', {
      duration: settings.scrub,
      ease: 'sine.out',
      onUpdate: () => setProgress(clock.progress),
    });
    scroll = ScrollTrigger.create({
      trigger: root,
      start: () => `top ${getComputedStyle(surface).top}`,
      end: () => `+=${root.offsetHeight - surface.offsetHeight}`,
      onUpdate: trigger => {
        root.dataset.targetProgress = trigger.progress.toFixed(4);
        easeTo?.(trigger.progress);
      },
      onRefresh: trigger => {
        root.dataset.targetProgress = trigger.progress.toFixed(4);
        easeTo?.tween.pause();
        clock.progress = progress = trigger.progress;
        measure();
      },
    });
  }

  return {
    setProgress,
    setSettings(next: SequenceSettings) {
      settings = next;
      frame.density = next.density;
      frame.warp = next.warp;
      frame.pointerRadius = next.pointerRadius;
      root.style.setProperty('--cinema-travel', `${next.travel}svh`);
      paint();
    },
    dispose() {
      scroll?.kill();
      easeTo?.tween.kill();
      observer.disconnect();
      pointer.dispose();
      surface.removeEventListener('focusout', resetFocus);
      cancelAnimationFrame(raf);
      sceneFrames.delete(surface);
      delete root.dataset.cinematic;
      delete root.dataset.progress;
      delete root.dataset.targetProgress;
      delete root.dataset.chapter;
      surface.removeAttribute('style');
      for (const { element } of planes) element.removeAttribute('style');
      root.style.removeProperty('--cinema-travel');
      graphics?.removeAttribute('style');
      graphics?.removeAttribute('data-relief');
      for (const element of [...overlays.map(item => item.element), ...studies.map(item => item.element), openingProducts]) {
        element?.removeAttribute('style');
        element?.removeAttribute('inert');
        element?.removeAttribute('data-editor-revealed');
        element?.removeAttribute('data-acquisition-revealed');
        element?.querySelector('[data-copy-actions]')?.removeAttribute('inert');
      }
    },
  };
}
