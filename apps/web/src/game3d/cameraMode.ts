// Which camera rig is active: the original fixed-angle chase rig, or the
// GTA5-style mouse-orbit chase camera. Plain mutable singleton — same
// reasoning as playerPosition.ts. FollowCamera reads this every frame inside
// its render loop, so pushing the toggle through React/zustand state would
// force a re-render for a value that changes only on a keypress, not buy
// anything for the 60x-a-second read.
export type CameraMode = 'fixed' | 'chase';
export const cameraModeState: { mode: CameraMode } = { mode: 'fixed' };
