import * as THREE from 'three';
import { alpineRelief } from './assets';
import type { LiveFrame } from './scene-frame';

const vertexShader = `
  varying vec2 surface;

  void main() {
    surface = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform sampler2D relief;
  uniform float reliefReady;
  uniform float time;
  uniform float pointerStrength;
  uniform float radius;
  uniform float warp;
  uniform float light;
  uniform float analysis;
  uniform float density;
  uniform vec2 pointer;
  uniform vec2 resolution;
  uniform vec4 photo;
  uniform vec4 crop;
  uniform vec3 plane;
  varying vec2 surface;

  void main() {
    vec2 p = gl_FragCoord.xy / resolution;
    vec2 delta = (vec2(p.x, 1.0 - p.y) - photo.xy) * vec2(resolution.x / resolution.y, 1.0);
    float c = cos(plane.x), s = sin(plane.x);
    vec2 image = mat2(c, -s, s, c) * delta / vec2(resolution.x / resolution.y, 1.0) / photo.zw;
    vec2 nearPointer = (p - pointer) / radius;
    float influence = exp(-dot(nearPointer, nearPointer) * 2.4) * pointerStrength;
    float ridge = sin(surface.x * 9.0 + surface.y * 5.0 + time * 0.09);
    float ground = p.y + ridge * 0.09 + influence * warp * 0.12;
    vec2 uv = (image - crop.xy) / max(crop.zw - crop.xy, vec2(0.001));
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    float notch = max(step(uv.x, plane.y) * step(1.0 - plane.y * 1.35, uv.y),
      step(1.0 - plane.y, uv.x) * step(1.0 - plane.y, uv.y));
    float aperture = smoothstep(0.35, 0.54, uv.x) * (1.0 - smoothstep(0.9, 1.0, uv.y)) * inside * (1.0 - notch);
    float luminance = texture2D(relief, vec2(image.x, 1.0 - image.y)).r;
    float level = luminance * density;
    float interval = abs(fract(level + 0.5) - 0.5);
    float edge = 1.0 - smoothstep(0.016, max(0.022, min(fwidth(level) * 0.76, 0.23)), interval);
    float region = 1.0 - smoothstep(0.17, 0.54, length((p - vec2(0.73, 0.34)) * vec2(1.58, 1.3)));
    float field = 1.0 - smoothstep(0.02, 0.055, abs(fract(ground * density + 0.5) - 0.5));
    float ink = edge * aperture * analysis * reliefReady * plane.z * 0.47;
    gl_FragColor = vec4(0.72, 0.85, 0.95, (ink + field * region * 0.13 * (1.0 - analysis)) * light * (1.0 + influence * 0.22));
  }
`;

export function createTerrain(invalidate: () => void) {
  let disposed = false;
  let relief: THREE.Texture | undefined;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      relief: { value: null },
      reliefReady: { value: 0 },
      time: { value: 0 },
      pointer: { value: new THREE.Vector2(0.5, 0.5) },
      resolution: { value: new THREE.Vector2(1, 1) },
      photo: { value: new THREE.Vector4(0, 0, 1, 1) },
      crop: { value: new THREE.Vector4(0, 0, 1, 1) },
      plane: { value: new THREE.Vector3(0, 0, 1) },
      pointerStrength: { value: 0 },
      radius: { value: 0.24 },
      warp: { value: 0.17 },
      light: { value: 0 },
      analysis: { value: 0 },
      density: { value: 25 },
    },
    vertexShader,
    fragmentShader,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), material);
  mesh.position.z = -0.45;

  function resize(camera: THREE.PerspectiveCamera, drawingSize: THREE.Vector2) {
    mesh.scale.set(6 * camera.aspect, 6, 1);
    material.uniforms.resolution!.value.copy(drawingSize);
  }

  function update(frame: LiveFrame) {
    const uniforms = material.uniforms;
    if (!relief && frame.field.analysis > 0.12) {
      relief = new THREE.TextureLoader().load(alpineRelief, () => {
        if (!disposed) {
          uniforms.reliefReady!.value = 1;
          invalidate();
        }
      });
      uniforms.relief!.value = relief;
    }
    uniforms.time!.value = frame.time;
    uniforms.pointer!.value.set(frame.pointer.x * 0.5 + 0.5, frame.pointer.y * 0.5 + 0.5);
    uniforms.photo!.value.set(frame.photo.x, frame.photo.y, frame.photo.width, frame.photo.height);
    uniforms.crop!.value.set(frame.photo.left, frame.photo.top, frame.photo.right, frame.photo.bottom);
    uniforms.plane!.value.set(frame.photo.angle, frame.photo.mask, frame.photo.opacity);
    uniforms.pointerStrength!.value = frame.pointer.strength;
    uniforms.light!.value = frame.field.light;
    uniforms.analysis!.value = frame.field.analysis;
    uniforms.density!.value = frame.density;
    uniforms.warp!.value = frame.warp;
    uniforms.radius!.value = Math.max(0.001, frame.pointerRadius);
  }

  return {
    mesh,
    resize,
    update,
    dispose() {
      disposed = true;
      relief?.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
