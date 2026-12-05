import { acquisitionEvents, visibleEventCount } from './acquisition-events';

const arrivalIntervals = [2400, 2800, 2550, 3150, 2700, 3000, 2350, 3250] as const;

export function mountAcquisitionFeed(root: HTMLElement, reduced: MediaQueryList) {
  const list = root.querySelector<HTMLOListElement>('[data-notification-list]');
  const control = root.querySelector<HTMLButtonElement>('[data-notification-toggle]');
  if (!list || !control) return;

  const cards = [...list.querySelectorAll<HTMLLIElement>('[data-slot]')];
  if (cards.length !== visibleEventCount) return;

  const cinema = root.closest('[data-cinema]');
  const events = new AbortController();
  const { signal } = events;
  let spare = cards[0]!.cloneNode(true) as HTMLLIElement;
  let nextEvent = visibleEventCount;
  let interval = 0;
  let remaining: number = arrivalIntervals[0];
  let deadline = 0;
  let timer: number | undefined;
  let onscreen = false;
  let suspended = false;
  let paused = false;

  const revealed = () => cinema?.getAttribute('data-cinematic') !== 'on' || root.hasAttribute('data-acquisition-revealed');
  const canPlay = () => onscreen && revealed() && !document.hidden && !reduced.matches && !suspended && !paused;

  function advance() {
    const event = acquisitionEvents[nextEvent]!;
    nextEvent = (nextEvent + 1) % acquisitionEvents.length;

    const incoming = spare;
    spare = cards.shift()!;
    spare.dataset.slot = 'exit';
    spare.dataset.moving = '';
    spare.setAttribute('aria-hidden', 'true');

    incoming.querySelector('strong')!.textContent = event.title;
    incoming.querySelector('.notification-copy span')!.textContent = event.detail;
    const time = incoming.querySelector('time')!;
    time.textContent = time.dateTime = event.time;
    incoming.querySelector('path')!.setAttribute('d', event.icon);
    incoming.toggleAttribute('data-outcome', event.outcome);
    incoming.removeAttribute('aria-hidden');
    cards.push(incoming);
    list!.append(incoming);
    cards.forEach((card, index) => {
      card.dataset.slot = String(index);
      card.dataset.moving = '';
    });
  }

  function stop() {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
      remaining = Math.max(0, deadline - performance.now());
    }
    root.removeAttribute('data-notifications-playing');
  }

  function schedule() {
    if (timer !== undefined) return;
    root.setAttribute('data-notifications-playing', '');
    deadline = performance.now() + remaining;
    timer = window.setTimeout(() => {
      timer = undefined;
      if (!canPlay()) {
        remaining = 0;
        stop();
        return;
      }
      advance();
      interval = (interval + 1) % arrivalIntervals.length;
      remaining = arrivalIntervals[interval]!;
      schedule();
    }, remaining);
  }

  function sync() {
    control!.hidden = reduced.matches || !revealed();
    if (canPlay()) schedule();
    else stop();
    if (reduced.matches) {
      spare.remove();
      for (const card of cards) card.removeAttribute('data-moving');
    }
  }

  // Geometric visibility cannot distinguish chapters that share the pinned stage.
  const viewport = new IntersectionObserver(([entry]) => {
    onscreen = (entry?.intersectionRatio ?? 0) >= 0.45;
    sync();
  }, { threshold: 0.45 });
  const scene = new MutationObserver(sync);
  viewport.observe(root);
  scene.observe(root, { attributes: true, attributeFilter: ['data-acquisition-revealed'] });
  if (cinema) scene.observe(cinema, { attributes: true, attributeFilter: ['data-cinematic'] });

  list.addEventListener('animationend', ({ target }) => {
    if (!(target instanceof HTMLLIElement)) return;
    target.removeAttribute('data-moving');
    if (target === spare) target.remove();
  }, { signal });
  control.addEventListener('click', () => {
    paused = !paused;
    control.textContent = paused ? 'Resume' : 'Pause';
    control.setAttribute('aria-label', paused ? 'Resume notifications' : 'Pause notifications');
    sync();
  }, { signal });
  reduced.addEventListener('change', sync, { signal });
  document.addEventListener('visibilitychange', sync, { signal });
  window.addEventListener('pageshow', () => {
    suspended = false;
    sync();
  }, { signal });
  window.addEventListener('pagehide', event => {
    suspended = true;
    stop();
    if (event.persisted) return;
    events.abort();
    viewport.disconnect();
    scene.disconnect();
  }, { signal });
  sync();
}
