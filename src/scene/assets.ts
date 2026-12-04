/** Original generated editorial imagery. Each crop is an independent plane. */
export const photographicAssets = {
  mountains: '/images/alpine-medium.webp',
  alpineDetail: '/images/alpine-medium.webp',
  architecture: '/images/concrete.webp',
  road: '/images/winding-road.webp',
  ocean: '/images/ocean-scene-480.webp',
  clouds: '/images/cloud-bank.webp',
  terrain: '/images/folded-terrain.webp',
  earth: '/images/orbit-scene-480.webp',
  topography: '/images/glacial-contours.webp',
} as const;

export type PhotoName = keyof typeof photographicAssets;

export const alpineSources = '/images/alpine-small.webp 720w, /images/alpine-medium.webp 1040w, /images/alpine-wide.webp 1536w';
export const alpineRelief = '/images/alpine-relief.webp';

export const expandedSources = {
  ocean: '/images/ocean-scene-480.webp 480w, /images/ocean-scene-768.webp 768w, /images/ocean-scene-1536.webp 1536w',
  earth: '/images/orbit-scene-480.webp 480w, /images/orbit-scene-768.webp 768w, /images/orbit-scene-1536.webp 1536w',
} as const;

export const photoPlanes = [
  { name: 'terrain', depth: 0.35, ratio: 360 / 239 },
  { name: 'topography', depth: 0.45, ratio: 380 / 253 },
  { name: 'clouds', depth: 0.4, ratio: 420 / 279 },
  { name: 'earth', depth: 0.65, ratio: 1.5 },
  { name: 'architecture', depth: 0.7, ratio: 440 / 293 },
  { name: 'mountains', depth: 0.8, ratio: 1.5 },
  { name: 'alpineDetail', depth: 1.22, ratio: 1.5 },
  { name: 'road', depth: 1.05, ratio: 510 / 339 },
  { name: 'ocean', depth: 1.2, ratio: 1.5 },
] as const satisfies ReadonlyArray<{ name: PhotoName; depth: number; ratio: number }>;

export const openingLayers: Partial<Record<PhotoName, number>> = {
  architecture: -1, topography: -1, clouds: 2, ocean: 4,
};
