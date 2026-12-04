import { gsap } from 'gsap';

export function setupProductNodes(root: HTMLElement, reduced: MediaQueryList, status = root) {
  const panels = [...root.querySelectorAll<HTMLElement>('[data-product]')];
  let hovered: HTMLElement | null = null;
  let focused: HTMLElement | null = null;
  let current: HTMLElement | null = null;
  let glow: ReturnType<typeof gsap.timeline> | undefined;

  function update() {
    const active = focused ?? hovered;
    if (active === current) return;
    const previousLight = current?.querySelector<HTMLElement>('.panel-light');
    glow?.kill();
    if (previousLight) previousLight.style.removeProperty('opacity');

    current = active;
    status.dataset.active = active?.dataset.product ?? '';
    const light = active?.querySelector<HTMLElement>('.panel-light');
    if (!light || reduced.matches) return;
    glow = gsap.timeline()
      .fromTo(light, { opacity: 0 }, { opacity: 0.85, duration: 0.26, ease: 'sine.out' })
      .to(light, { opacity: 0, duration: 0.95, ease: 'sine.inOut', clearProps: 'opacity' });
  }

  const cleanups = panels.map((panel) => {
    const enter = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      hovered = panel;
      update();
    };
    const leave = () => { hovered = null; update(); };
    const focus = () => { focused = panel; update(); };
    const blur = () => { focused = null; update(); };
    panel.addEventListener('pointerenter', enter);
    panel.addEventListener('pointerleave', leave);
    panel.addEventListener('focus', focus);
    panel.addEventListener('blur', blur);
    return () => {
      panel.removeEventListener('pointerenter', enter);
      panel.removeEventListener('pointerleave', leave);
      panel.removeEventListener('focus', focus);
      panel.removeEventListener('blur', blur);
    };
  });

  return () => {
    cleanups.forEach(cleanup => cleanup());
    glow?.kill();
    current?.querySelector<HTMLElement>('.panel-light')?.style.removeProperty('opacity');
  };
}
