import { gsap } from 'gsap';
import type { createRoom } from './room';
import { createRotation, wrapIndex } from './rotation';
import { galleryDefaults } from './settings';

const driftPerMillisecond = 0.00012;
const mobileAdvanceDelay = 7000;
const resumeDelay = 3000;

type Gesture = {
  id: number;
  startX: number;
  startY: number;
  lastX: number;
  lastTime: number;
  velocity: number;
  dragging: boolean;
};

export function mountGallery(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-gallery-stage]');
  const canvas = stage?.querySelector('canvas');
  const catalog = root.querySelector<HTMLElement>('[data-gallery-catalog]');
  const status = root.querySelector<HTMLElement>('[data-gallery-status]');
  const counter = root.querySelector<HTMLElement>('[data-gallery-counter]');
  const playback = root.querySelector<HTMLButtonElement>('[data-gallery-autoplay]');
  const cards = [...root.querySelectorAll<HTMLElement>('[data-exhibit]')];
  const indexLinks = [...root.querySelectorAll<HTMLElement>('[data-gallery-index]')];
  if (!stage || !canvas || !catalog || !cards.length) return;
  const surface = stage;
  const track = catalog;
  const settings = { ...galleryDefaults };
  const media = matchMedia('(min-width: 800px) and (prefers-reduced-motion: no-preference)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const { signal } = events;
  let room: ReturnType<typeof createRoom> | undefined;
  let inView = false;
  let stageVisible = false;
  let trackVisible = false;
  let loading = false;
  let failed = false;
  let contextLost = false;
  let disposed = false;
  let raf = 0;
  let mobileFrame = 0;
  let mobileTimer = 0;
  let resumeTimer = 0;
  let lastDriftFrame = 0;
  let mobileDirection = 1;
  let hover = false;
  let autoplay = true;
  let active = 0;
  let arrival = 1;
  let scrollDestination: number | undefined;
  let pendingFragment = '';
  let gesture: Gesture | undefined;
  let detailTween: gsap.core.Tween | undefined;

  function canAutoplay() {
    const focused = document.activeElement;
    return autoplay && !disposed && !contextLost && !document.hidden && !reduced.matches &&
      !hover && !resumeTimer && !gesture && (focused === playback || !root.contains(focused));
  }

  function invalidate() {
    if (!room || !stageVisible || document.hidden || contextLost || raf) return;
    raf = requestAnimationFrame(now => {
      const drifting = root.dataset.view === '3d' && canAutoplay();
      if (drifting && lastDriftFrame) {
        const selected = rotation.advance(Math.min(64, now - lastDriftFrame) * driftPerMillisecond);
        if (selected !== undefined && selected !== active) announce(selected, true, true);
      }
      lastDriftFrame = drifting ? now : 0;
      room?.draw(rotation.position, settings, arrival);
      raf = 0;
      if (drifting) invalidate();
    });
  }

  const rotation = createRotation(cards.length, settings, invalidate, index => announce(index, true));

  function announce(index: number, transition = false, automatic = false) {
    const changed = active !== index;
    active = index;
    const immersive = root.dataset.view === '3d';
    root.dataset.selected = cards[index]!.dataset.exhibit;
    if (counter) counter.textContent = String(index + 1).padStart(2, '0');
    if (status && changed && !automatic) status.textContent = `${cards[index]!.dataset.name}, ${index + 1} of ${cards.length}`;
    cards.forEach((card, i) => { card.hidden = immersive && i !== index; });
    indexLinks.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    detailTween?.kill();
    const detail = cards[index]!.querySelector('.exhibit-detail');
    if (detail && changed && transition && immersive && !reduced.matches) {
      detailTween = gsap.fromTo(detail, { opacity: 0.45, y: 5 }, {
        opacity: 1, y: 0, duration: settings.transition * 0.65, ease: 'power2.out', clearProps: 'opacity,transform',
      });
    }
  }

  function moveStatic(index: number, automatic = false) {
    scrollDestination = index;
    track.scrollTo({ left: cards[index]!.offsetLeft, behavior: reduced.matches ? 'instant' : 'smooth' });
    announce(index, false, automatic);
  }

  function syncAutoplay() {
    window.clearTimeout(mobileTimer);
    if (!canAutoplay()) {
      lastDriftFrame = 0;
      return;
    }
    if (root.dataset.view === '3d') invalidate();
    else if (trackVisible && cards.length > 1) {
      mobileTimer = window.setTimeout(() => {
        if (active + mobileDirection < 0 || active + mobileDirection >= cards.length) mobileDirection *= -1;
        moveStatic(active + mobileDirection, true);
        syncAutoplay();
      }, mobileAdvanceDelay);
    }
  }

  function holdAutoplay() {
    window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => {
      resumeTimer = 0;
      syncAutoplay();
    }, resumeDelay);
    syncAutoplay();
  }

  function updatePlayback() {
    if (!playback) return;
    playback.hidden = reduced.matches;
    playback.textContent = autoplay ? 'Pause' : 'Play';
    playback.setAttribute('aria-label', autoplay ? 'Pause automatic browsing' : 'Start automatic browsing');
    syncAutoplay();
  }

  function select(index: number, direction = 0) {
    holdAutoplay();
    const wrapped = wrapIndex(index, cards.length);
    if (root.dataset.view === '3d') {
      if (direction) rotation.step(direction);
      else rotation.select(wrapped);
      return;
    }
    moveStatic(wrapped);
  }

  function selectFragment(moveFocus: boolean) {
    const hash = window.location.hash;
    const index = cards.findIndex(card => card.id && `#${card.id}` === hash);
    if (index === -1) {
      pendingFragment = '';
      return;
    }
    const card = cards[index]!;
    holdAutoplay();
    const immersive = root.dataset.view === '3d';
    pendingFragment = immersive ? '' : hash;
    if (immersive) {
      rotation.select(index, true);
    } else {
      scrollDestination = index;
      track.scrollTo({ left: card.offsetLeft, behavior: 'instant' });
    }
    announce(index);
    if (moveFocus) {
      (immersive ? surface : root).scrollIntoView({ block: 'start', behavior: 'instant' });
      if (!immersive) card.querySelector('.exhibit-copy a')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      card.focus({ preventScroll: true });
    }
  }

  function resize() {
    if (root.dataset.view !== '3d') return;
    room?.resize(surface.clientWidth, surface.clientHeight);
    updateArrival();
    invalidate();
  }

  function updateArrival() {
    if (!room || root.hasAttribute('data-gallery-lab') || root.dataset.view !== '3d') return;
    const viewport = Math.max(1, window.innerHeight);
    const top = surface.getBoundingClientRect().top / viewport;
    const progress = Math.max(0, Math.min(1, (0.96 - top) / 0.56));
    const next = progress * progress * (3 - 2 * progress);
    if (Math.abs(arrival - next) < 0.001) return;
    arrival = next;
    invalidate();
  }

  function fallback() {
    const focusWasInStage = document.activeElement === surface;
    root.dataset.view = 'static';
    surface.tabIndex = -1;
    track.tabIndex = 0;
    rotation.halt();
    detailTween?.kill();
    cards.forEach(card => card.querySelector('.exhibit-detail')?.removeAttribute('style'));
    scrollDestination = undefined;
    announce(active);
    track.scrollLeft = cards[active]!.offsetLeft;
    if (focusWasInStage) indexLinks[active]?.focus({ preventScroll: true });
    syncAutoplay();
  }

  function showRoom() {
    root.dataset.view = '3d';
    surface.tabIndex = 0;
    track.tabIndex = -1;
    rotation.select(active, true);
    announce(active);
    holdAutoplay();
    resize();
    if (inView && pendingFragment === window.location.hash && pendingFragment === `#${cards[active]!.id}`) {
      surface.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    pendingFragment = '';
  }

  async function syncRoom() {
    if (!media.matches) {
      if (room) fallback();
      room?.dispose();
      room = undefined;
      contextLost = false;
      return;
    }
    if (!inView || loading || room || failed || disposed) return;
    loading = true;
    try {
      const { createRoom } = await import('./room');
      if (!media.matches || disposed) return;
      const preparedRoom = createRoom(canvas!, cards.map(card => ({
        name: card.dataset.name!,
        purpose: card.dataset.purpose!,
        ink: card.dataset.ink!,
        cover: card.querySelector('img')!.src,
      })), color => surface.style.setProperty('--gallery-light', color));
      room = preparedRoom;
      await preparedRoom.ready;
      if (room === preparedRoom && !disposed && !contextLost) showRoom();
    } catch {
      failed = true;
      fallback();
    } finally {
      loading = false;
      if (!room && media.matches) void syncRoom();
    }
  }

  function pause() {
    rotation.setPaused(!stageVisible || document.hidden || contextLost);
    if (!stageVisible || document.hidden || contextLost) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else invalidate();
    syncAutoplay();
  }

  const galleryObserver = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? false;
    void syncRoom();
  });
  const stageObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === surface) stageVisible = entry.isIntersecting;
      else trackVisible = entry.isIntersecting;
    }
    if (stageVisible) updateArrival();
    pause();
  });
  const sizeObserver = new ResizeObserver(resize);
  galleryObserver.observe(root);
  stageObserver.observe(surface);
  stageObserver.observe(track);
  sizeObserver.observe(surface);
  window.addEventListener('scroll', () => {
    if (stageVisible) updateArrival();
  }, { passive: true, signal });

  root.dataset.view = 'static';
  root.dataset.controls = 'on';
  updatePlayback();
  announce(0);
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  selectFragment(navigation?.type !== 'back_forward');
  window.addEventListener('hashchange', () => selectFragment(true), { signal });
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element) || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = event.target.closest('a')?.getAttribute('href');
    if (href !== window.location.hash || !cards.some(card => card.id && `#${card.id}` === href)) return;
    event.preventDefault();
    selectFragment(true);
  }, { signal });

  function scrollIndex() {
    if (root.dataset.view !== 'static' || mobileFrame) return;
    mobileFrame = requestAnimationFrame(() => {
      mobileFrame = 0;
      if (root.dataset.view !== 'static') return;
      const left = track.scrollLeft;
      let nearest = 0;
      for (let i = 1; i < cards.length; i++) {
        if (Math.abs(cards[i]!.offsetLeft - left) < Math.abs(cards[nearest]!.offsetLeft - left)) nearest = i;
      }
      if (scrollDestination !== undefined && scrollDestination !== nearest) return;
      scrollDestination = undefined;
      if (nearest !== active) announce(nearest);
    });
  }
  track.addEventListener('scroll', scrollIndex, { passive: true, signal });
  const resumeNativeScroll = () => {
    scrollDestination = undefined;
    holdAutoplay();
  };
  track.addEventListener('pointerdown', resumeNativeScroll, { passive: true, signal });
  track.addEventListener('wheel', resumeNativeScroll, { passive: true, signal });
  track.addEventListener('focusin', resumeNativeScroll, { signal });
  for (const area of [surface, track]) {
    area.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      hover = true;
      syncAutoplay();
    }, { signal });
    area.addEventListener('pointerleave', () => {
      hover = false;
      syncAutoplay();
    }, { signal });
  }
  root.addEventListener('focusin', syncAutoplay, { signal });
  root.addEventListener('focusout', () => queueMicrotask(syncAutoplay), { signal });
  playback?.addEventListener('click', () => {
    autoplay = !autoplay;
    window.clearTimeout(resumeTimer);
    resumeTimer = 0;
    updatePlayback();
  }, { signal });

  root.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button[data-gallery-step], button[data-gallery-index]');
    if (!button) return;
    const direction = Number(button.dataset.galleryStep ?? 0);
    select(direction ? active + direction : Number(button.dataset.galleryIndex), direction);
  }, { signal });

  root.addEventListener('keydown', event => {
    if (event.target !== surface && !(event.target instanceof HTMLButtonElement) &&
      !(event.target instanceof HTMLAnchorElement && event.target.hasAttribute('data-gallery-index'))) return;
    const directHref = event.target === surface ? cards[active]?.dataset.directHref : undefined;
    const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (direction) select(active + direction, direction);
    else if (event.key === 'Home') select(0);
    else if (event.key === 'End') select(cards.length - 1);
    else if (event.key === 'Enter' && directHref) window.open(directHref, '_blank', 'noopener');
    else return;
    event.preventDefault();
  }, { signal });

  surface.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || contextLost || !room) return;
    rotation.halt();
    gesture = {
      id: event.pointerId, startX: event.clientX, startY: event.clientY,
      lastX: event.clientX, lastTime: event.timeStamp, velocity: 0, dragging: false,
    };
    holdAutoplay();
  }, { signal });

  surface.addEventListener('pointermove', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    if (!gesture.dragging) {
      const dx = Math.abs(event.clientX - gesture.startX);
      const dy = Math.abs(event.clientY - gesture.startY);
      if (dy > 8 && dy > dx) { gesture = undefined; rotation.release(0); holdAutoplay(); return; }
      if (dx < 8 || dx < dy * 1.15) return;
      gesture.dragging = true;
      surface.setPointerCapture(event.pointerId);
      surface.dataset.dragging = '';
    }
    const pixelsPerPanel = Math.max(190, surface.clientWidth * 0.23);
    const delta = (gesture.lastX - event.clientX) / pixelsPerPanel * settings.sensitivity;
    const elapsed = Math.max(8, event.timeStamp - gesture.lastTime);
    const instantaneous = Math.max(-13, Math.min(13, delta * 1000 / elapsed));
    gesture.velocity = gesture.velocity * 0.48 + instantaneous * 0.52;
    gesture.lastX = event.clientX;
    gesture.lastTime = event.timeStamp;
    rotation.set(rotation.position + delta);
  }, { signal });

  function endGesture(event: PointerEvent, cancelled = false) {
    if (!gesture || event.pointerId !== gesture.id) return;
    const { dragging, velocity, lastTime } = gesture;
    gesture = undefined;
    holdAutoplay();
    delete surface.dataset.dragging;
    if (surface.hasPointerCapture(event.pointerId)) surface.releasePointerCapture(event.pointerId);
    if (cancelled || dragging) {
      rotation.release(cancelled || event.timeStamp - lastTime > 90 ? 0 : velocity);
      return;
    }
    const picked = room?.pick(event.clientX, event.clientY);
    if (picked === null || picked === undefined) {
      rotation.release(0);
      return;
    }
    const directHref = cards[picked]?.dataset.directHref;
    if (directHref) window.open(directHref, '_blank', 'noopener');
    else rotation.select(picked);
  }

  surface.addEventListener('pointerup', event => endGesture(event), { signal });
  surface.addEventListener('pointercancel', event => endGesture(event, true), { signal });
  surface.addEventListener('lostpointercapture', event => {
    // Touch starts with implicit capture on the canvas and transfers it to the stage.
    if (event.target === surface) endGesture(event, true);
  }, { signal });
  surface.addEventListener('pointerleave', event => {
    if (!gesture?.dragging) endGesture(event, true);
  }, { signal });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    fallback();
    pause();
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    if (room && media.matches) showRoom();
  }, { signal });
  document.addEventListener('visibilitychange', pause, { signal });
  media.addEventListener('change', syncRoom, { signal });
  reduced.addEventListener('change', updatePlayback, { signal });

  return {
    settings,
    refresh: invalidate,
    dispose() {
      disposed = true;
      events.abort();
      galleryObserver.disconnect();
      stageObserver.disconnect();
      sizeObserver.disconnect();
      rotation.halt();
      detailTween?.kill();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(mobileFrame);
      window.clearTimeout(mobileTimer);
      window.clearTimeout(resumeTimer);
      room?.dispose();
      surface.style.removeProperty('--gallery-light');
    },
  };
}
