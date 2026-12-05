import { defaultSequence } from './sequence';

export type Environment = {
  density: number;
  displacement: number;
  opacity: number;
  pointer: number;
  perspective: number;
  illumination: number;
  surface: number;
  transition: number;
  yaw: number;
  drift: number;
};

const environment = (
  density: number, displacement: number, opacity: number, pointer: number,
  perspective: number, illumination: number, yaw: number, drift: number, transition = 0.32,
): Environment => ({ density, displacement, opacity, pointer, perspective, illumination, yaw, drift, transition, surface: 0 });

export const environmentLabels = {
  opening: 'Opening collage', design: 'Architectural spread', systems: 'Alpine study',
  flow: 'Workflow', orbit: 'Orbital interlude', resolution: 'Editorial handoff',
  work: 'Selected work', solutions: 'Capabilities', products: 'Product portfolio',
  resources: 'Engineering journal', company: 'Contact',
} as const;

export type EnvironmentName = keyof typeof environmentLabels;
export type Environments = Record<EnvironmentName, Environment>;
export type EnvironmentPreview = { states: Environments; position: number };
export const environmentPreviews = new WeakMap<HTMLElement, EnvironmentPreview>();
export const environmentNames = Object.keys(environmentLabels) as EnvironmentName[];
export const editorialNames = ['work', 'solutions', 'products', 'resources', 'company'] as const;
const sceneEnvironments: Partial<Record<string, EnvironmentName>> = {
  opening: 'opening', design: 'design', relief: 'systems', swell: 'flow', orbit: 'orbit', handoff: 'resolution', return: 'opening',
};
export const cinematicEnvironments = defaultSequence.frames.flatMap(({ id, at }): EnvironmentStop[] => {
  const name = sceneEnvironments[id];
  return name ? [[at, name]] : [];
});

export const defaultEnvironments: Environments = {
  opening:    environment(18, 0.45, 0.075, 0.27, 0.23, 0.37, -0.26, 0.00),
  design:     environment(16, 0.36, 0.087, 0.21, 0.17, 0.52, -0.19, 0.18),
  systems:    environment(27, 0.54, 0,     0.12, 0.14, 0.46, -0.08, 0.32),
  flow:       environment(20, 0.68, 0.1,   0.23, 0.32, 0.40,  0.19, 0.62),
  orbit:      environment(13, 0.52, 0.06,  0.17, 0.49, 0.31,  0.25, 0.85),
  resolution: environment(17, 0.39, 0.135, 0.24, 0.24, 0.48,  0.04, 1.02),
  work:       environment(18, 0.52, 0.15,  0.23, 0.27, 0.54, -0.14, 1.27),
  solutions:  environment(21, 0.65, 0.18,  0.29, 0.43, 0.58,  0.14, 1.66),
  products:   { ...environment(15, 0.37, 0.105, 0.12, 0.20, 0.36, 0.18, 2.04), surface: 1 },
  resources:  environment(24, 0.59, 0.15,  0.22, 0.14, 0.53,  0.12, 2.38),
  company:    environment(15, 0.48, 0.16,  0.19, 0.37, 0.48, -0.1,  2.82),
};

export type EnvironmentStop = readonly [position: number, name: EnvironmentName];
const environmentKeys = Object.keys(defaultEnvironments.opening) as (keyof Environment)[];

export function sampleEnvironment(stops: readonly EnvironmentStop[], position: number, states: Environments, out: Environment) {
  let index = 1;
  while (index < stops.length - 1 && position > stops[index]![0]) index++;
  const [start, from] = stops[index - 1]!;
  const [end, to] = stops[index]!;
  const fraction = Math.max(0, Math.min(1, (position - start) / Math.max(end - start, 0.001)));
  const eased = fraction * fraction * (3 - 2 * fraction);
  for (const key of environmentKeys) out[key] = states[from][key] + (states[to][key] - states[from][key]) * eased;
  return fraction < 0.5 ? from : to;
}

export function easeEnvironment(current: Environment, target: Environment, amount: number) {
  let moving = false;
  for (const key of environmentKeys) {
    const difference = target[key] - current[key];
    if (Math.abs(difference) <= 0.0005) current[key] = target[key];
    else {
      current[key] += difference * amount;
      moving = true;
    }
  }
  return moving;
}
