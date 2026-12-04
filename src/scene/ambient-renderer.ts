import { Camera, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2 } from 'three';
import type { Environment } from './environment';

const vertex = `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragment = `
  uniform vec2 resolution;
  uniform vec2 pointer;
  uniform float pointerStrength;
  uniform float density, displacement, opacity, perspective, illumination, yaw, drift;
  uniform float surface;

  // An elongated summit and its flanks, in the local coordinates of the fault.
  float ridge(vec2 p, vec2 size) {
    vec2 q = p / size;
    return exp(-dot(q, q));
  }

  float elevation(vec2 p) {
    p.x += 0.18 * sin(p.y * 2.4 + p.x * 1.12)
      + 0.10 * sin(p.y * 5.8 - p.x * 1.62);
    float main = ridge(p - vec2(0.48, 0.06), vec2(0.57, 1.18));
    float shoulder = ridge(p - vec2(0.18, 0.59), vec2(0.33, 0.56));
    float foothill = ridge(p - vec2(0.82, -0.52), vec2(0.40, 0.80));
    float basin = ridge(p - vec2(0.66, 0.34), vec2(0.25, 0.57));
    float strata = sin(p.x * 10.0 + sin(p.y * 3.1)) * 0.036
      + sin(p.x * 18.0 - p.y * 4.7) * 0.016;
    return main * 0.92 + shoulder * 0.38 + foothill * 0.34 - basin * 0.31
      + strata * displacement + p.y * 0.081;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    vec2 p = uv - 0.5;
    float aspect = resolution.x / resolution.y;
    p.x *= aspect;
    vec2 focus = (uv - pointer) * vec2(aspect, 1.0);
    float influence = exp(-dot(focus, focus) * 14.0) * pointerStrength;
    p += vec2(focus.x - focus.y * 0.4, focus.y + focus.x * 0.38) * influence * 0.23;

    float tilt = 1.0 + p.y * perspective * 1.52;
    p = p / tilt;
    float c = cos(yaw), s = sin(yaw);
    vec2 map = mat2(c, s, -s, c) * p * vec2(1.72, 2.08);
    map += vec2(sin(drift * 1.04) * 0.43, drift * 0.29);
    map.x += sin(map.y * 2.0 + drift * 0.8) * displacement * 0.19;

    float water = 0.57 + p.y * 0.53 + sin(p.x * 2.5 + p.y * 4.2 + drift) * 0.032
      + sin(p.x * 6.0 - p.y * 2.0) * 0.009;
    float h = mix(elevation(map), water, surface);
    float level = h * density;
    float interval = abs(fract(level + 0.5) - 0.5);
    float gradient = fwidth(level);
    float width = clamp(gradient * 0.68, 0.014, 0.26);
    float line = 1.0 - smoothstep(width * 0.12, width, interval);
    float indexLine = 1.0 - step(0.5, mod(floor(level + 0.5), 5.0));
    line *= (0.66 + 0.34 * indexLine) * smoothstep(0.002, 0.016, gradient);
    line *= 1.0 - smoothstep(0.32, 0.76, gradient);

    vec2 normal = clamp(vec2(dFdx(h), dFdy(h)) * resolution.y * 0.43, -1.0, 1.0);
    vec2 source = vec2(-0.78 + illumination * 0.56, 0.63);
    float light = clamp(0.43 + dot(normal, source) * 0.45 + illumination * 0.21, 0.12, 0.98);
    float edges = smoothstep(0.01, 0.21, uv.x) * (1.0 - smoothstep(0.88, 1.0, uv.x));
    float waterline = exp(-pow((uv.y - 0.34) * 2.65, 2.0));
    float field = mix(smoothstep(-0.08, 0.42, h), waterline * 0.80, surface) * edges;
    float editorial = mix(0.28, 0.94, smoothstep(0.24, 0.76, uv.x));
    float lower = mix(0.58, 1.0, 1.0 - smoothstep(0.34, 0.94, uv.y));
    float wash = field * light * 0.22;
    vec3 ink = mix(vec3(0.10, 0.18, 0.28), vec3(0.45, 0.60, 0.74), light);
    gl_FragColor = vec4(ink, opacity * field * editorial * lower * (line * (0.44 + 0.37 * light) + wash));
  }
`;

export function createAmbientLayer() {
  const material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    uniforms: {
      resolution: { value: new Vector2(1, 1) },
      pointer: { value: new Vector2(0.5, 0.5) },
      pointerStrength: { value: 0 },
      density: { value: 18 }, displacement: { value: 0 }, opacity: { value: 0 },
      perspective: { value: 0 }, illumination: { value: 0 }, yaw: { value: 0 }, drift: { value: 0 },
      surface: { value: 0 },
    },
  });
  const geometry = new PlaneGeometry(2, 2);
  const quad = new Mesh(geometry, material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new Camera();
  const uniforms = material.uniforms;

  return {
    scene,
    camera,
    resolution: uniforms.resolution!.value as Vector2,
    update(state: Environment, x: number, y: number, strength: number) {
      uniforms.pointer!.value.set(x, y);
      uniforms.pointerStrength!.value = strength * state.pointer;
      uniforms.density!.value = state.density;
      uniforms.displacement!.value = state.displacement;
      uniforms.opacity!.value = state.opacity;
      uniforms.perspective!.value = state.perspective;
      uniforms.illumination!.value = state.illumination;
      uniforms.yaw!.value = state.yaw;
      uniforms.drift!.value = state.drift;
      uniforms.surface!.value = state.surface;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
