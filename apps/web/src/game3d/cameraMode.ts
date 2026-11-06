// Which camera rig is active. Plain mutable singleton — same reasoning as
// playerPosition.ts. FollowCamera reads this every frame inside its render
// loop, so pushing the toggle through React/zustand state would force a
// re-render for a value that changes only on a keypress, not buy anything
// for the 60x-a-second read.
//
//   'fixed'     — 1: the original locked-angle rig, never rotates.
//   'chase'     — 2: rotates to stay behind the player/vehicle's own facing,
//                 but no manual look — the "previous version" of the chase
//                 cam, kept once free-look (below) turned out to feel too
//                 hands-off-able for some tastes and mode 3 was added instead
//                 of replacing this outright.
//   'chaseFree' — 3: GTA5-style pointer-locked mouse-look. The view stays
//                 where you put it, on foot and standing still; only a moving
//                 vehicle eases it back, once the mouse goes quiet. See
//                 CityCanvas.tsx for both.
export type CameraMode = 'fixed' | 'chase' | 'chaseFree';
export const cameraModeState: { mode: CameraMode } = { mode: 'fixed' };
