export function trackPointer(element: HTMLElement, onChange?: () => void) {
  const target = { x: 0, y: 0 };
  let active = false;

  function move(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    const bounds = element.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    active = true;
    target.x = 2 * (event.clientX - bounds.left) / bounds.width - 1;
    target.y = 1 - 2 * (event.clientY - bounds.top) / bounds.height;
    onChange?.();
  }

  function leave() {
    active = false;
    target.x = 0;
    target.y = 0;
    onChange?.();
  }

  element.addEventListener('pointermove', move);
  element.addEventListener('pointerleave', leave);
  return {
    target,
    get active() { return active; },
    dispose() {
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerleave', leave);
    },
  };
}
