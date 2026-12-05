import * as THREE from 'three';
import { createRenderer, fitDrawingBuffer } from '../scene/renderer';
import type { Exhibit } from './catalog';
import type { GallerySettings } from './settings';
import { createContactShadowMaterial, createFloor, createReflectionMaterial } from './floor';

const turn = Math.PI * 2;
type Cover = Pick<Exhibit, 'name' | 'purpose' | 'cover' | 'ink'>;
const steel = new THREE.Color('#526a83');
const reflectionSteel = new THREE.Color('#8197b0');
const reflectedHeight = 0.53;
const coverWidth = 480;
const coverHeight = 720;
const printScale = 2;

function sampleCoverLight(image: HTMLImageElement, context: CanvasRenderingContext2D) {
  context.drawImage(image, 0, 0, 16, 24);
  const { data } = context.getImageData(1, 2, 14, 16);
  let r = 0, g = 0, b = 0, total = 0;
  for (let i = 0; i < data.length; i += 4) {
    const red = data[i]!, green = data[i + 1]!, blue = data[i + 2]!;
    const weight = (red * 0.21 + green * 0.72 + blue * 0.07) / 255;
    r += red * weight;
    g += green * weight;
    b += blue * weight;
    total += weight;
  }
  const scale = 1 / (255 * Math.max(total, 1));
  return new THREE.Color().setRGB(r * scale, g * scale, b * scale, THREE.SRGBColorSpace).lerp(steel, 0.64);
}

function makeCover(image: HTMLImageElement, exhibit: Cover) {
  const canvas = document.createElement('canvas');
  canvas.width = coverWidth * printScale;
  canvas.height = coverHeight * printScale;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(printScale, printScale);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, coverWidth, coverHeight);
  const shadow = context.createLinearGradient(0, 465, 0, coverHeight);
  shadow.addColorStop(0, '#06090d00');
  shadow.addColorStop(1, '#06090dbb');
  context.fillStyle = shadow;
  context.fillRect(0, 465, coverWidth, coverHeight - 465);
  context.fillStyle = exhibit.ink;
  context.fillRect(35, 570, 409, 1);
  context.fillStyle = '#f5f2ed';
  context.font = '64px "Instrument Serif", Georgia, serif';
  context.fillText(exhibit.name, 34, 636, 411);
  context.fillStyle = exhibit.ink;
  context.font = '15px "IBM Plex Mono", monospace';
  context.fillText(exhibit.purpose.toUpperCase(), 37, 677, 400);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeReflectionArtwork(image: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createRoom(canvas: HTMLCanvasElement, exhibits: Cover[], setLight: (color: string) => void) {
  const renderer = createRenderer(canvas, true);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 75);
  const gaze = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const faceGeometry = new THREE.PlaneGeometry(1, 1);
  const slabGeometry = new THREE.BoxGeometry(1, 1, 0.04);
  const shadowMaterial = createContactShadowMaterial();
  const { floor, uniforms } = createFloor();
  scene.add(floor);
  const floorTint = uniforms.tint.value;
  const swatch = document.createElement('canvas');
  swatch.width = 16;
  swatch.height = 24;
  const swatchContext = swatch.getContext('2d', { willReadFrequently: true });
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let lastTint = '';
  let disposed = false;
  let previousPosition = 0;
  let previousDrift = 0;
  const fonts = Promise.all([
    document.fonts.load('64px "Instrument Serif"'),
    document.fonts.load('15px "IBM Plex Mono"'),
  ]);

  const panels = exhibits.map((exhibit, index) => {
    const group = new THREE.Group();
    const light = new THREE.Color(exhibit.ink).lerp(steel, 0.76);
    const face = new THREE.Mesh(faceGeometry, new THREE.MeshBasicMaterial({ color: exhibit.ink }));
    const slab = new THREE.Mesh(slabGeometry, new THREE.MeshBasicMaterial({ color: '#303840' }));
    const reflected = createReflectionMaterial();
    const reflection = new THREE.Mesh(faceGeometry, reflected.material);
    const shadow = new THREE.Mesh(faceGeometry, shadowMaterial);
    face.position.z = 0.022;
    face.userData.index = index;
    // The mirrored artwork shares the face's pose and starts on its exact bottom edge.
    reflection.position.set(0, -0.5 - reflectedHeight / 2, face.position.z);
    reflection.scale.y = reflectedHeight;
    reflection.visible = false;
    shadow.position.set(0, -0.5, 0.035);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.13, 0.52, 1);
    shadow.renderOrder = 1;
    group.add(slab, face, reflection, shadow);
    scene.add(group);

    const image = new Image();
    image.src = exhibit.cover;
    const ready = Promise.all([image.decode(), fonts]).then(() => {
      if (disposed) return;
      const texture = makeCover(image, exhibit);
      if (!texture) return;
      if (swatchContext) light.copy(sampleCoverLight(image, swatchContext));
      texture.anisotropy = anisotropy;
      face.material.map = texture;
      face.material.needsUpdate = true;
      const artwork = makeReflectionArtwork(image);
      reflected.uniforms.artwork.value = artwork;
      reflected.uniforms.tint.value.copy(light).lerp(reflectionSteel, 0.76);
      reflection.visible = !!artwork;
    }).catch(() => {
      // An unavailable cover leaves the color and its matching semantic exhibit intact.
    });
    return { group, face, slab, reflected, light, ready };
  });
  const faces = panels.map(panel => panel.face);

  function resize(width: number, height: number) {
    if (!width || !height) return;
    fitDrawingBuffer(renderer, width, height, 2_200_000, 1.6);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function draw(position: number, settings: GallerySettings, arrival: number) {
    if (disposed) return;
    const step = turn / panels.length;
    const halfTurn = panels.length / 2;
    const delta = THREE.MathUtils.euclideanModulo(position - previousPosition + halfTurn, panels.length) - halfTurn;
    previousDrift += delta * 0.8;
    previousPosition = position;
    const distance = 7.68 + Math.max(0, 1.76 - camera.aspect) * 1.9;
    const spread = THREE.MathUtils.clamp(0.39 + camera.aspect * 0.35, 0.98, 2.5);
    const wide = THREE.MathUtils.smoothstep(camera.aspect, 2.5, 3.6);
    const approached = 1 - arrival;
    camera.fov = settings.perspective;
    camera.position.set(0, 2.23, distance + approached * 0.24);
    gaze.set(0, 1.22, 0);
    camera.lookAt(gaze);
    camera.updateProjectionMatrix();
    const first = Math.floor(position);
    const blend = THREE.MathUtils.smoothstep(position - first, 0, 1);
    floorTint.copy(panels[THREE.MathUtils.euclideanModulo(first, panels.length)]!.light)
      .lerp(panels[THREE.MathUtils.euclideanModulo(first + 1, panels.length)]!.light, blend);
    const tint = floorTint.getStyle();
    if (tint !== lastTint) {
      setLight(tint);
      lastTint = tint;
    }
    uniforms.atmosphere.value = settings.atmosphere;

    for (let i = 0; i < panels.length; i++) {
      const { group, face, slab, reflected } = panels[i]!;
      const arc = THREE.MathUtils.euclideanModulo((i - position) * step + Math.PI, turn) - Math.PI;
      const arcFraction = arc / Math.PI;
      // Close the spacing on the visible arc while the rear of the ring opens up.
      const angle = arc * (0.53 + 0.47 * arcFraction * arcFraction);
      const depth = Math.cos(angle);
      const light = THREE.MathUtils.smoothstep(depth, -0.64, 1);
      const visibility = THREE.MathUtils.smoothstep(depth, -0.72, -0.09);
      const foreground = THREE.MathUtils.smoothstep(depth, 0.71, 1);
      const peripheral = 1 - THREE.MathUtils.smoothstep(depth, 0.02, 0.65);
      const spacing = (1 + peripheral * 0.13) * (1 - (1 - peripheral) * wide * 0.15);
      group.visible = visibility > 0.01;
      group.position.set(
        Math.sin(angle) * settings.radius * settings.spacing * (spread + approached * 0.08) * spacing,
        settings.height / 2,
        (depth - 1) * settings.radius * 0.73 + foreground * 0.33 - approached * 0.37,
      );
      group.rotation.y = angle * (0.34 - approached * 0.035);
      group.scale.set(settings.width, settings.height, 1);
      face.visible = group.visible;
      face.material.color.setScalar(0.03 + light * visibility * (0.68 + settings.atmosphere * 0.21));
      slab.material.color.setScalar(0.028 + light * 0.047);
      reflected.uniforms.strength.value = settings.reflection * visibility * (0.32 + 0.68 * light);
      reflected.uniforms.distortion.value = settings.distortion;
      reflected.uniforms.drift.value = previousDrift;
    }
    renderer.render(scene, camera);
  }

  return {
    ready: Promise.all(panels.map(panel => panel.ready)),
    draw,
    resize,
    pick(clientX: number, clientY: number) {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return null;
      pointer.set(2 * (clientX - left) / width - 1, 1 - 2 * (clientY - top) / height);
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(faces, false).find(item => item.object.visible);
      return hit ? (hit.object.userData.index as number) : null;
    },
    dispose() {
      disposed = true;
      for (const { face, slab, reflected } of panels) {
        face.material.map?.dispose();
        face.material.dispose();
        slab.material.dispose();
        reflected.uniforms.artwork.value?.dispose();
        reflected.material.dispose();
      }
      faceGeometry.dispose();
      slabGeometry.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      shadowMaterial.dispose();
      renderer.dispose();
    },
  };
}
