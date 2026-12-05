import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { Texture } from 'three';
import { galleryDefaults } from './settings';

const uvVertex = `
  varying vec2 artUv;
  void main() {
    artUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export function createFloor() {
  const uniforms = {
    tint: { value: new Color('#435775') },
    atmosphere: { value: galleryDefaults.atmosphere },
  };
  const floor = new Mesh(new PlaneGeometry(120, 120), new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 room;
      void main() {
        room = (modelMatrix * vec4(position, 1.0)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float atmosphere;
      varying vec2 room;
      void main() {
        vec2 footprint = room * vec2(0.105, 0.29);
        float pool = exp(-dot(footprint, footprint));
        gl_FragColor = vec4(tint * 0.25, pool * (0.09 + atmosphere * 0.22));
        #include <colorspace_fragment>
      }
    `,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.012;
  floor.renderOrder = -2;
  return { floor, uniforms };
}

export function createReflectionMaterial() {
  const uniforms = {
    artwork: { value: null as Texture | null },
    tint: { value: new Color('#8197b0') },
    strength: { value: 0 },
    distortion: { value: 0 },
    drift: { value: 0 },
  };
  return {
    uniforms,
    material: new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: uvVertex,
      fragmentShader: `
        uniform sampler2D artwork;
        uniform vec3 tint;
        uniform float strength, distortion, drift;
        varying vec2 artUv;

        void main() {
          float depth = 1.0 - artUv.y;
          float roughness = depth * (0.65 + 0.35 * depth);
          vec2 source = vec2(artUv.x, 0.035 + pow(depth, 0.54) * 0.93);
          source.x += sin(depth * 38.0 - drift) * distortion * roughness * 0.11;
          vec2 blur = vec2(0.004, 0.008) + roughness * vec2(0.082, 0.15);
          vec3 paint = texture2D(artwork, source).rgb * 0.4
            + texture2D(artwork, source + blur).rgb * 0.15
            + texture2D(artwork, source - blur).rgb * 0.15
            + texture2D(artwork, source + vec2(-blur.x, blur.y)).rgb * 0.15
            + texture2D(artwork, source + vec2(blur.x, -blur.y)).rgb * 0.15;
          float value = pow(dot(paint, vec3(0.2126, 0.7152, 0.0722)), 0.72);
          float edge = min(artUv.x, 1.0 - artUv.x);
          float silhouette = smoothstep(0.0, 0.019 + roughness * 0.19, edge);
          float fade = exp(-depth * 5.9) * (1.0 - smoothstep(0.24, 0.68, depth));
          gl_FragColor = vec4(tint * (0.16 + value * 1.31), strength * silhouette * fade);
          #include <colorspace_fragment>
        }
      `,
    }),
  };
}

export function createContactShadowMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: uvVertex,
    fragmentShader: `
      varying vec2 artUv;
      void main() {
        vec2 edge = abs(artUv * 2.0 - 1.0);
        float span = 1.0 - smoothstep(0.76, 1.0, edge.x);
        float depth = exp(-9.0 * edge.y * edge.y) * (1.0 - smoothstep(0.55, 1.0, edge.y));
        gl_FragColor = vec4(0.0012, 0.002, 0.0035, span * depth * 0.52);
        #include <colorspace_fragment>
      }
    `,
  });
}
