import { resetPose, type Pose } from './pose-math';

/** A neutral pose (unit scale, no rotation or offset, opaque) for pose tests. */
export const freshPose = (): Pose => resetPose({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 });
