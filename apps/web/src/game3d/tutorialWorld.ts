// What the first-run tutorial needs from the 3D scene, and the other way round.
// Plain mutable singleton, same reasoning as playerPosition.ts: read every frame
// on both sides, so a store would only add re-renders.
//
// Tutorial -> scene:
//   target     a world point to mark with a beacon ("your house is here"), or null
//   cameraYaw  extra rotation of the fixed camera around the player, radians
//   cameraZoom multiplier on the fixed camera's distance (1 = normal)
//     The last two drive the opening fly-over; both rest at their neutral values.
//
// Scene -> tutorial:
//   screen     where `target` lands on screen, in CSS pixels, so the DOM layer
//              can point an arrow at it. `onScreen` false means it is off the
//              edge (or behind the camera) and x/y are already clamped to the
//              edge in its direction.
export const tutorialWorld: {
    target: { x: number; z: number; color: string } | null;
    cameraYaw: number;
    cameraZoom: number;
    screen: { x: number; y: number; onScreen: boolean };
} = {
    target: null,
    cameraYaw: 0,
    cameraZoom: 1,
    screen: { x: 0, y: 0, onScreen: false },
};
