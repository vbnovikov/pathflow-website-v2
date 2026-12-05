export const galleryDefaults = {
  radius: 4.2,
  spacing: 1.04,
  width: 2.28,
  height: 3.42,
  perspective: 36,
  reflection: 0.32,
  distortion: 0.16,
  damping: 5.5,
  sensitivity: 0.83,
  atmosphere: 0.65,
  transition: 0.48,
};

export type GallerySettings = typeof galleryDefaults;
type Control = [key: keyof GallerySettings, label: string, min: number, max: number, step: number];

export const galleryControls: Record<string, readonly Control[]> = {
  'Room and artwork': [
    ['radius', 'Gallery radius', 3, 6, 0.05],
    ['spacing', 'Panel spacing', 0.8, 1.3, 0.01],
    ['width', 'Panel width', 1.65, 2.75, 0.01],
    ['height', 'Panel height', 2.45, 3.9, 0.01],
    ['perspective', 'Camera field of view', 30, 47, 0.1],
  ],
  'Surface and light': [
    ['reflection', 'Reflection intensity', 0, 0.9, 0.01],
    ['distortion', 'Reflection distortion', 0, 0.75, 0.01],
    ['atmosphere', 'Atmospheric light', 0, 1, 0.01],
  ],
  'Interaction': [
    ['damping', 'Inertia damping', 2.5, 9, 0.1],
    ['sensitivity', 'Drag sensitivity', 0.4, 1.55, 0.01],
    ['transition', 'Selection transition', 0.12, 0.9, 0.01],
  ],
};
