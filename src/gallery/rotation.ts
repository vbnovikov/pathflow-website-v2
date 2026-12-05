import { gsap } from 'gsap';
import type { GallerySettings } from './settings';

export const wrapIndex = (index: number, count: number) => ((index % count) + count) % count;

export function createRotation(
  count: number,
  settings: GallerySettings,
  onChange: (position: number) => void,
  onSelection: (index: number) => void,
) {
  const state = { position: 0 };
  let destination = 0;
  let spin: gsap.core.Tween | undefined;
  let paused = false;

  function set(position: number) {
    state.position = position;
    onChange(position);
  }

  function halt() {
    spin?.kill();
    spin = undefined;
    destination = Math.round(state.position);
  }

  function snap(target: number, duration = settings.transition) {
    halt();
    destination = target;
    onSelection(wrapIndex(target, count));
    if (Math.abs(target - state.position) < 0.001) {
      set(wrapIndex(target, count));
      destination = state.position;
      return;
    }
    spin = gsap.to(state, {
      position: target, duration, ease: 'power3.out', paused,
      onUpdate: () => onChange(state.position),
      onComplete() {
        destination = wrapIndex(target, count);
        set(destination);
        spin = undefined;
      },
    });
  }

  return {
    get position() { return state.position; },
    halt,
    set,
    advance(distance: number) {
      if (spin) return;
      set(wrapIndex(state.position + distance, count));
      destination = Math.round(state.position);
      return wrapIndex(destination, count);
    },
    step(direction: number) { snap(destination + direction); },
    select(index: number, instant = false) {
      const current = Math.round(state.position);
      const offset = wrapIndex(index - current + count / 2, count) - count / 2;
      if (instant) {
        halt();
        destination = index;
        set(index);
      } else snap(current + offset);
    },
    release(velocity: number) {
      const coast = Math.max(-1.65, Math.min(1.65, velocity / settings.damping));
      const target = Math.round(state.position + coast);
      snap(target, settings.transition + Math.min(0.38, Math.abs(coast) * 0.19));
    },
    setPaused(value: boolean) {
      paused = value;
      spin?.paused(value);
    },
  };
}
