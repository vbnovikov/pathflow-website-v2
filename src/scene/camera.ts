import { PerspectiveCamera } from 'three';
import type { LiveFrame } from './scene-frame';

export function createCamera() {
  return new PerspectiveCamera(38, 1, 0.15, 55);
}

export function resizeCamera(camera: PerspectiveCamera, width: number, height: number) {
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

export function positionCamera(camera: PerspectiveCamera, frame: LiveFrame) {
  const pose = frame.camera;
  camera.position.set(pose.x + frame.pointer.x * 0.07, pose.y + frame.pointer.y * 0.04, pose.z);
  camera.rotation.set(pose.tilt, pose.yaw, 0, 'YXZ');
  if (camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
}
