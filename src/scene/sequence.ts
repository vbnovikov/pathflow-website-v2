import { openingLayers, photoPlanes, type PhotoName } from './assets';

export const chapterNames = ['Introduction', 'Design', 'Computation', 'Flow', 'Orbit', 'Resolution'] as const;
export const copyNames = ['intro', 'design', 'systems', 'flow', 'orbit', 'resolve'] as const;
export const studyNames = ['acquisitions', 'editor', 'intake'] as const;

export type PlanePose = {
  x: number; y: number; width: number; height: number;
  scale: number; angle: number; depth: number; opacity: number;
  cropX: number; cropY: number; mask: number; layer: number;
};
export type CopyPose = { x: number; y: number; opacity: number };
export type StudyPose = CopyPose & { width: number };
export type CameraPose = { x: number; y: number; z: number; tilt: number; yaw: number; fov: number };
export type FieldPose = { light: number; analysis: number; mist: number; grid: number; draft: number; current: number; route: number; map: number };

export type Composition = {
  id: string;
  label: string;
  chapter: typeof chapterNames[number];
  at: number;
  camera: CameraPose;
  field: FieldPose;
  planes: Record<PhotoName, PlanePose>;
  copy: Record<typeof copyNames[number], CopyPose>;
  studies: Record<typeof studyNames[number], StudyPose>;
};

export type SequenceSettings = {
  travel: number;
  scrub: number;
  pointer: number;
  pointerRadius: number;
  density: number;
  warp: number;
  speed: number;
  frames: Composition[];
};

type PlaneLayout = [
  x: number, y: number, width: number, height: number, opacity: number,
  mask?: number, cropX?: number, cropY?: number, angle?: number, scale?: number, layer?: number, depth?: number,
];

function layout(positions: Partial<Record<PhotoName, PlaneLayout>>) {
  return Object.fromEntries(photoPlanes.map(({ name, depth }) => {
    const defaults = name === 'alpineDetail' ? [57, 43, 21, 19, 0] as const : [60, 30, 25, 40, 0] as const;
    const [x, y, width, height, opacity, mask = 0, cropX = 0.5, cropY = 0.47, angle = 0, scale = 1, layer = openingLayers[name] ?? 0, parallax = depth] =
      positions[name] ?? defaults;
    return [name, { x, y, width, height, opacity, mask, cropX, cropY, angle, scale, depth: parallax, layer }];
  })) as Record<PhotoName, PlanePose>;
}

const camera = (x = 0, y = 0, z = 8, fov = 38, yaw = 0, tilt = 0): CameraPose => ({ x, y, z, fov, yaw, tilt });
const copy = (opacity: number, x = 0, y = 0): CopyPose => ({ opacity, x, y });
const field = (light: number, analysis: number, mist: number, grid: number, draft = 0, current = 0, route = 0, map = 0): FieldPose =>
  ({ light, analysis, mist, grid, draft, current, route, map });
const study = (x: number, y: number, width: number, opacity = 0): StudyPose => ({ x, y, width, opacity });
const studies = (acquisitions = study(18, 46, 35), editor = study(55, 40, 39), intake = study(42, 73, 48)): Composition['studies'] =>
  ({ acquisitions, editor, intake });

function lingerComposition(frame: Composition, until: number, direction = 1): Composition[] {
  const planes = { ...frame.planes };
  for (const { name } of photoPlanes) {
    const pose = frame.planes[name];
    const shift = pose.depth * direction;
    planes[name] = {
      ...pose,
      x: pose.x + shift * 0.88,
      y: pose.y - pose.depth * 0.72,
      scale: pose.scale * (1 + pose.depth * 0.012),
    };
  }
  return [frame, {
    ...frame,
    id: `${frame.id}-hold`,
    label: `${frame.label} (drift)`,
    at: until,
    planes,
    camera: { ...frame.camera, x: frame.camera.x + direction * 0.02, y: frame.camera.y + 0.014 },
  }];
}

function text(active: typeof copyNames[number], x?: number, y?: number): Composition['copy'] {
  const positions: Record<typeof copyNames[number], CopyPose> = {
    intro: copy(0, -40, -32),
    design: copy(0, 64, 27),
    systems: copy(0, 6, 29),
    flow: copy(0, 6, 24),
    orbit: copy(0, 54, 38),
    resolve: copy(0, 6, 34),
  };
  positions[active] = copy(1, x ?? positions[active].x, y ?? positions[active].y);
  return positions;
}

const opening: Composition = {
  id: 'opening', label: 'Opening collage', chapter: 'Introduction', at: 0,
  camera: camera(),
  field: field(0.36, 0.04, 0, 0.28),
  planes: layout({
    mountains: [50.7, 2.5, 42.8, 53.5, 1, 12, 0.49, 0.4],
    architecture: [41, 10.3, 16, 36.2, 0.8, 0, 0.72],
    road: [43, 47, 21.4, 27, 0.92, 8, 0.44],
    ocean: [59.2, 66, 16.8, 15, 0.82, 0, 0.62],
    clouds: [72, 25, 25.5, 27, 0.49],
    terrain: [55, 56, 18, 26, 0.43],
    earth: [74, 54.5, 23.6, 26, 0.62, 0, 0.61, 0.83, 0, 1.14],
    topography: [47, 54, 41, 26, 0.32],
  }),
  copy: text('intro', 0, 0),
  studies: studies(),
};

const sourceEditor: Composition = {
  id: 'editor', label: 'Engineering code session', chapter: 'Computation', at: 0.395,
  camera: camera(0.045, 0.055, 8.12, 38.5, 0.01),
  field: field(0.8, 0.58, 0.12, 0.5, 0.24, 0, 0.2),
  planes: layout({
    mountains: [44, 9, 49, 45, 0.91, 5, 0.54, 0.39, 0, 1, 1, 0.78],
    alpineDetail: [31, 53, 27, 24, 0.63, 4, 0.29, 0.8, -0.6, 1.35, 3],
    architecture: [7, 10, 24, 33, 0.38, 5, 0.64, 0.35, -0.3, 1, -1],
    road: [16, 65, 27, 20, 0.46, 8, 0.45, 0.58, 0, 1, 0],
    ocean: [76, 73, 18, 14, 0.35, 2, 0.7],
    clouds: [71, 5, 26, 28, 0.24],
    terrain: [63, 42, 34, 46, 0.59, 5, 0.65, 0.5, 0, 1, 0],
    earth: [76, 74, 21, 15, 0.26],
    topography: [38, 51, 41, 34, 0.5, 0, 0.61],
  }),
  copy: text('systems', 6, 30),
  studies: { ...studies(), editor: study(47, 27, 47, 1) },
};

export const defaultSequence: SequenceSettings = {
  travel: 370,
  scrub: 1.12,
  pointer: 0.68,
  pointerRadius: 0.24,
  density: 21,
  warp: 0.17,
  speed: 0.65,
  frames: [
    ...lingerComposition(opening, 0.059),
    {
      id: 'separation', label: 'Separate the fragments', chapter: 'Introduction', at: 0.111,
      camera: camera(0.05, -0.04, 7.9, 38, -0.009),
      field: field(0.19, 0.04, 0.06, 0.16, 0.25),
      planes: layout({
        mountains: [55, 5, 36, 46, 0.96, 9, 0.5, 0.38],
        architecture: [33, 10, 23, 47, 0.94, 3, 0.67, 0.49, -1],
        road: [32, 51, 28, 25, 0.63, 6, 0.44, 0.57],
        ocean: [68, 65, 19, 19, 0.6, 3, 0.62],
        clouds: [75, 26, 23, 25, 0.32],
        terrain: [57, 51, 23, 23, 0.31],
        earth: [80, 60, 18, 23, 0.44],
        topography: [46, 56, 34, 25, 0.2],
      }),
      copy: { ...text('intro', -14, -12), intro: copy(0.7, -14, -12) },
      studies: studies(study(26, 49, 29)),
    },
    ...lingerComposition({
      id: 'design', label: 'Acquisition notifications', chapter: 'Design', at: 0.187,
      camera: camera(0.14, 0.06, 7.95, 38, -0.013, 0.006),
      field: field(0.13, 0.04, 0.1, 0.2, 0.92, 0, 0.09),
      planes: layout({
        architecture: [6, 10, 35, 63, 1, 6, 0.63, 0.32, -0.7, 1, 1, 1.12],
        mountains: [52, 12, 30, 21, 0.63, 0, 0.52, 0.33, 0, 1, 0, 0.4],
        road: [5, 58, 24, 24, 0.48, 11, 0.44, 0.56, 0, 1, 0],
        ocean: [52, 70, 12, 11, 0.22, 0, 0.68],
        clouds: [73, 7, 25, 23, 0.31],
        terrain: [73, 70, 22, 15, 0.32, 9, 0.6],
        earth: [78, 69, 17, 15, 0.19],
        topography: [59, 71, 21, 14, 0.22],
      }),
      copy: text('design', 61, 36),
      studies: studies(study(19, 35, 35, 1)),
    }, 0.264, -1),
    {
      id: 'relief', label: 'Photograph and tonal contours', chapter: 'Computation', at: 0.337,
      camera: camera(0.05, 0.08, 8.1, 39, 0.01),
      field: field(1.05, 1, 0.12, 0.45, 0.1, 0, 0.17),
      planes: layout({
        mountains: [43, 12, 49, 51, 0.96, 5, 0.51, 0.42, 0, 1, 1, 0.78],
        alpineDetail: [37, 49, 21, 24, 0.78, 0, 0.26, 0.89, -0.6, 2, 3],
        architecture: [3, 7, 18, 17, 0.42, 0, 0.67, 0.4, 0, 1, -1],
        road: [16, 68, 26, 20, 0.54, 9, 0.45, 0.58, 0, 1, 0],
        ocean: [76, 73, 18, 14, 0.48, 2, 0.7],
        clouds: [72, 5, 25, 27, 0.23],
        terrain: [64, 43, 32, 46, 0.68, 3, 0.65, 0.5, 0, 1, 0],
        earth: [75, 75, 23, 12, 0.26],
        topography: [39, 57, 39, 32, 0.49, 0, 0.61],
      }),
      copy: text('systems', 6, 30),
      studies: studies(study(36, 52, 27), study(55.5, 34, 40, 0.36)),
    },
    ...lingerComposition(sourceEditor, 0.509, -1),
    ...lingerComposition({
      id: 'swell', label: 'Currents and operational handoffs', chapter: 'Flow', at: 0.592,
      camera: camera(-0.06, -0.03, 8.18, 38, 0.008, -0.012),
      field: field(0.13, 0.1, 0.09, 0.24, 0.07, 0.93, 0.88),
      planes: layout({
        mountains: [11, 65, 22, 16, 0.44, 0, 0.54, 0.42, -0.6, 1, 0],
        alpineDetail: [49, 19, 18, 13, 0.3, 3, 0.45, 0.54, 0, 1.24, 0],
        architecture: [31, 12, 15, 27, 0.45, 0, 0.64],
        road: [32, 18, 25, 40, 0.79, 4, 0.46, 0.69, -1, 1, 1],
        ocean: [49, 23, 46, 51, 1, 7, 0.56, 0.47, 0.4, 1, 3, 1.02],
        clouds: [71, 11, 25, 25, 0.28],
        terrain: [61, 64, 23, 24, 0.39],
        earth: [75, 64, 22, 23, 0.48, 2, 0.58, 0.58],
        topography: [38, 63, 26, 24, 0.31],
      }),
      copy: text('flow', 6, 27),
      studies: studies(study(55, 36, 26), study(74, 54, 20), study(29, 68, 60, 1)),
    }, 0.648),
    {
      id: 'reframe', label: 'Fold the wave beneath the orbital plate', chapter: 'Orbit', at: 0.701,
      camera: camera(-0.09, 0.025, 8.2, 38.5),
      field: field(0.12, 0.08, 0.12, 0.31, 0.03, 0.4, 0.35, 0.48),
      planes: layout({
        mountains: [36, 18, 27, 18, 0.47, 6, 0.6, 0.41],
        alpineDetail: [43, 53, 21, 17, 0.44, 4, 0.42, 0.8, 0, 1.18],
        architecture: [22, 13, 16, 33, 0.32, 2, 0.64],
        road: [42, 58, 27, 22, 0.62, 5, 0.45, 0.61, -0.5, 1, 1],
        ocean: [56, 57, 36, 29, 0.8, 7, 0.62, 0.5, 0.2, 1, 2],
        clouds: [18, 7, 28, 28, 0.37],
        terrain: [72, 17, 18, 16, 0.39],
        earth: [25, 25, 41, 47, 0.86, 9, 0.58, 0.46, -0.3, 1, 2],
        topography: [31, 59, 28, 25, 0.41],
      }),
      copy: { ...text('orbit', 57, 34), orbit: copy(0, 57, 34) },
      studies: studies(study(56, 36, 25), study(71, 55, 24), study(34, 72, 51)),
    },
    ...lingerComposition({
      id: 'orbit', label: 'Spatial relationships', chapter: 'Orbit', at: 0.751,
      camera: camera(-0.1, 0.07, 8.27, 39, -0.009),
      field: field(0.15, 0.07, 0.14, 0.45, 0, 0.16, 0.23, 0.85),
      planes: layout({
        mountains: [48, 12, 24, 23, 0.52, 5, 0.61, 0.48],
        alpineDetail: [36, 56, 22, 18, 0.44, 6, 0.6, 0.65, 0, 1.06],
        architecture: [17, 18, 17, 38, 0.3, 5, 0.7],
        road: [56, 63, 25, 17, 0.49, 3, 0.45, 0.62, 0, 1, 2],
        ocean: [62, 69, 17, 17, 0.45, 0, 0.62, 0.5, 0, 1, 1],
        clouds: [8, 7, 27, 30, 0.42],
        terrain: [70, 15, 19, 18, 0.49],
        earth: [6, 22, 45, 53, 1, 11, 0.58, 0.42, -0.55, 1, 2],
        topography: [28, 55, 28, 26, 0.44],
      }),
      copy: text('orbit', 57, 36),
      studies: studies(study(61, 38, 25), study(64, 58, 26), study(37, 72, 46)),
    }, 0.797),
    ...lingerComposition({
      id: 'handoff', label: 'Editorial handoff', chapter: 'Resolution', at: 0.873,
      camera: camera(),
      field: field(0.09, 0.11, 0.35, 0.23, 0, 0.06, 0.09, 0.37),
      planes: layout({
        mountains: [65, 24, 29, 34, 0.61, 6, 0.57, 0.32],
        alpineDetail: [77, 46, 15, 15, 0.32, 0, 0.47, 0.73, 0, 1.08],
        architecture: [60, 30, 16, 36, 0.35, 0, 0.78],
        road: [65, 54, 20, 16, 0.53, 3, 0.47, 0.66],
        ocean: [78, 61, 15, 13, 0.35, 2, 0.65],
        clouds: [83, 15, 15, 33, 0.21],
        terrain: [69, 64, 24, 16, 0.32],
        earth: [73, 51, 25, 24, 0.31],
        topography: [61, 56, 37, 22, 0.42],
      }),
      copy: text('resolve', 6, 32),
      studies: studies(),
    }, 0.925, -1),
    { ...opening, id: 'return', label: 'Return to the opening collage', at: 0.99 },
  ],
};

