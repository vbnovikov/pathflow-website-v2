import type { CameraPose, FieldPose } from './sequence';

export type LiveFrame = {
  camera: CameraPose;
  field: FieldPose;
  pointer: { x: number; y: number; strength: number };
  photo: { x: number; y: number; width: number; height: number; angle: number; mask: number; opacity: number; left: number; top: number; right: number; bottom: number };
  density: number;
  warp: number;
  pointerRadius: number;
  time: number;
  onPaint?: () => void;
};

export const sceneFrames = new WeakMap<HTMLElement, LiveFrame>();
