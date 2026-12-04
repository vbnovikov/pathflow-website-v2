import { Color, Matrix4, PlaneGeometry } from 'three';
import type { ShaderMaterial } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { galleryDefaults } from './settings';

export function createFloor() {
  const floor = new Reflector(new PlaneGeometry(120, 120), {
    textureWidth: 512,
    textureHeight: 256,
    multisample: 0,
    clipBias: 0.002,
    color: new Color('#101c2d'),
    shader: {
      name: 'Pathflow exhibition stone',
      uniforms: {
        tDiffuse: { value: null },
        color: { value: new Color() },
        textureMatrix: { value: new Matrix4() },
        intensity: { value: galleryDefaults.reflection },
        distortion: { value: galleryDefaults.distortion },
        atmosphere: { value: galleryDefaults.atmosphere },
        tint: { value: new Color('#435775') },
        drift: { value: 0 },
        motion: { value: 0 },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 mirror;
        varying vec3 floorPosition;

        void main() {
          mirror = textureMatrix * vec4(position, 1.0);
          floorPosition = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec3 color, tint;
        uniform float intensity, distortion, atmosphere, drift, motion;
        varying vec4 mirror;
        varying vec3 floorPosition;

        void main() {
          vec2 room = floorPosition.xz;
          vec2 uv = mirror.xy / mirror.w;
          float ripple = sin(room.y * 8.5 + room.x * 0.9 - drift * 1.8)
            + 0.35 * sin(room.y * 21.0 - room.x * 1.4 + drift * 2.3);
          uv.x += ripple * distortion * (0.002 + motion * 0.003);
          uv.y += sin(room.x * 5.0 + room.y * 5.0 + drift) * distortion * 0.0012;
          vec2 blur = vec2(0.0022, 0.0015) * (1.0 + max(0.0, room.y) * 0.56);
          vec4 reflected = texture2D(tDiffuse, uv) * 0.44
            + texture2D(tDiffuse, uv + blur) * 0.17
            + texture2D(tDiffuse, uv - blur) * 0.17
            + texture2D(tDiffuse, uv + vec2(blur.x, -blur.y)) * 0.11
            + texture2D(tDiffuse, uv + vec2(-blur.x, blur.y)) * 0.11;
          float pool = exp(-dot(room * vec2(0.105, 0.22), room * vec2(0.105, 0.22)));
          float distanceFade = exp(-max(0.0, room.y - 0.14) * 0.69)
            * (1.0 - smoothstep(2.4, 5.7, room.y));
          float footprint = 1.0 - smoothstep(5.0, 11.0, abs(room.x));
          float nearEdge = smoothstep(0.015, 0.18, uv.y);
          float reflection = reflected.a * intensity * distanceFade * footprint * nearEdge;
          float surface = pool * (0.1 + atmosphere * 0.23) * nearEdge;
          vec3 stone = mix(color, tint * 0.34, pool * atmosphere * 0.5);
          vec3 reflectedColor = reflected.rgb / max(reflected.a, 0.001) * 0.68;
          float alpha = reflection + surface * (1.0 - reflection);
          vec3 result = (reflectedColor * reflection + stone * surface * (1.0 - reflection)) / max(alpha, 0.001);
          gl_FragColor = vec4(result, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    },
  });
  floor.rotation.x = -Math.PI / 2;
  const material = floor.material as ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;
  return { floor, uniforms: material.uniforms };
}
